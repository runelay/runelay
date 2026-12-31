import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
import { GATEWAY_INFO } from "@/modules/gateway/constants/gateway.constants";
import { workspace } from "./workspace";

type Server = { command: string; args: string[] } | { url: string };
type Definitions = { instructions: string; tools: unknown[] };

const SEARCH_LIMIT = 3;
const IMPORT_SIZE = 100;
const CONNECT_TIMEOUT_MS = 45_000;

const tokens = (value: unknown) => encode(typeof value === "string" ? value : JSON.stringify(value)).length;
const definitionTokens = ({ instructions, tools }: Definitions) => tokens(instructions) + tokens(tools);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const mean = (values: number[]) => Math.round(sum(values) / values.length);

const readDirect = async (server: Server): Promise<Definitions> => {
  const client = new Client({ name: "runelay-benchmark", version: "1.0.0" });
  const transport =
    "url" in server
      ? new StreamableHTTPClientTransport(new URL(server.url))
      : new StdioClientTransport({ ...server, stderr: "ignore" });
  try {
    await client.connect(transport, { timeout: CONNECT_TIMEOUT_MS });
    const tools: unknown[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.listTools({ cursor });
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor);
    return { instructions: client.getInstructions() ?? "", tools };
  } finally {
    await client.close();
  }
};

const data = mkdtempSync(join(tmpdir(), "runelay-tokens-"));
process.on("exit", () => rmSync(data, { recursive: true, force: true }));
Object.assign(process.env, {
  RUNELAY_DATA: data,
  RUNELAY_SECRET: "benchmark-secret-0123456789abcdef0123456789",
  RUNELAY_SETUP_TOKEN: "benchmark-setup-token",
  RUNELAY_ENABLE_STDIO: "true",
  RUNELAY_ENABLE_EXECUTE: "true",
  PUBLIC_URL: "http://localhost:4312",
  ALLOW_SIGNUP: "true",
});

const serversPath = Bun.argv[2] ?? join(import.meta.dir, "servers.json");
const servers: [string, Server][] = Object.entries(await Bun.file(serversPath).json());

const direct = await Promise.all(
  servers.map(async ([name, server]) => {
    try {
      return { name, server, definitions: await readDirect(server) };
    } catch (error) {
      throw new Error(`${name} did not answer`, { cause: error });
    }
  }),
);

const { migrateAuth } = await import("@/modules/auth/lib/migrate-auth");
await migrateAuth();
const { call, signUp } = await import("../../helpers");
const { cookie } = await signUp("Benchmark");

const post = async (path: string, json: unknown) => {
  const response = await call(path, { method: "POST", cookie, json });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return response.json();
};

const rpc = async (method: string, params: unknown = {}) => {
  const response = await call("/v1/mcp", {
    method: "POST",
    cookie,
    headers: { accept: "application/json, text/event-stream" },
    json: { jsonrpc: "2.0", id: 1, method, params },
  });
  const answer = (await response.json()) as { result?: unknown; error?: unknown };
  if (answer.error) throw new Error(`${method}: ${JSON.stringify(answer.error)}`);
  return answer.result;
};

await Promise.all(
  direct.map(async ({ name, server, definitions }) => {
    const config = "url" in server ? { kind: "mcp", ...server, headers: {} } : { kind: "stdio", ...server, env: {} };
    const { data: source } = (await post("/v1/sources", { name, config })) as {
      data: { status: string; toolCount: number };
    };
    if (source.status !== "ok" || source.toolCount !== definitions.tools.length)
      throw new Error(`${name} connected to runelay as ${source.status} with ${source.toolCount} tools`);
  }),
);
for (let start = 0; start < workspace.memories.length; start += IMPORT_SIZE)
  await post("/v1/memories/import", {
    memories: workspace.memories
      .slice(start, start + IMPORT_SIZE)
      .map((memory) => ({ ...memory, type: "project" })),
  });
await post("/v1/skills/import", {
  skills: workspace.skills.map((skill) => ({ ...skill, name: skill.slug, body: skill.description })),
});

const { instructions } = (await rpc("initialize", {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "runelay-benchmark", version: "1.0.0" },
})) as { instructions: string };
const { tools } = (await rpc("tools/list")) as { tools: unknown[] };

const lookUp = async (code: string, expected: string) => {
  const answer = (await rpc("tools/call", { name: "execute", arguments: { code } })) as {
    isError?: boolean;
    content: { text: string }[];
  };
  const text = answer.content.map((part) => part.text).join("\n");
  if (answer.isError) throw new Error(text);
  return { tokens: tokens({ code }) + tokens(text), found: text.includes(expected) };
};

const search = (query: string, kind: string) =>
  `const { data } = await runelay.search_context(${JSON.stringify({ query, kind, limit: SEARCH_LIMIT })});`;

const memories: Awaited<ReturnType<typeof lookUp>>[] = [];
const skills: typeof memories = [];
for (const task of workspace.tasks) {
  memories.push(
    await lookUp(
      `${search(task.memoryQuery, "memory")}\nconst pages = await Promise.all(data.map(({ slug }) => runelay.read_memory({ slug })));\nreturn pages.map(({ data }) => ({ slug: data.slug, body: data.body }));`,
      `"${task.memory}"`,
    ),
  );
  skills.push(
    await lookUp(
      `${search(task.skillQuery, "skill")}\nreturn data.map(({ slug, description }) => ({ slug, description }));`,
      `"${task.skill}"`,
    ),
  );
}

const memoryText = workspace.memories.map(({ name, body }) => `## ${name}\n\n${body}`).join("\n\n");
const skillText = workspace.skills.map(({ slug, description }) => `- ${slug}: ${description}`).join("\n");
const toolCount = sum(direct.map(({ definitions }) => definitions.tools.length));

const rows = [
  {
    part: `Connectors (${direct.length} apps, ${toolCount} tools)`,
    direct: sum(direct.map(({ definitions }) => definitionTokens(definitions))),
    runelay: definitionTokens({ instructions, tools }),
  },
  {
    part: `Context (${workspace.memories.length} memories)`,
    direct: tokens(memoryText),
    runelay: mean(memories.map((result) => result.tokens)),
  },
  {
    part: `Skills (${workspace.skills.length} skills)`,
    direct: tokens(skillText),
    runelay: mean(skills.map((result) => result.tokens)),
  },
];
rows.push({
  part: "Total",
  direct: sum(rows.map((row) => row.direct)),
  runelay: sum(rows.map((row) => row.runelay)),
});

const found = (results: typeof memories) => `${results.filter((result) => result.found).length}/${results.length}`;

console.info(`\nrunelay ${GATEWAY_INFO.version}, o200k_base, ${new Date().toISOString().slice(0, 10)}\n`);
console.table(
  direct.map(({ name, definitions }) => ({
    app: name,
    tools: definitions.tools.length,
    tokens: definitionTokens(definitions),
  })),
);
console.table(rows.map((row) => ({ ...row, saved: `${((1 - row.runelay / row.direct) * 100).toFixed(1)}%` })));
const missed = workspace.tasks.flatMap((task, index) => [
  ...(memories[index]?.found ? [] : [`memory ${task.memory}, searched "${task.memoryQuery}"`]),
  ...(skills[index]?.found ? [] : [`skill ${task.skill}, searched "${task.skillQuery}"`]),
]);
if (missed.length) console.info(`Missed:\n${missed.join("\n")}`);
console.info(`Right item in the results: memories ${found(memories)}, skills ${found(skills)}`);
process.exit(0);
