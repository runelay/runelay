import { fail, ok } from "@runelay/shared";
import { z } from "zod";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { withinSearchWait } from "@/modules/connectors/services/connection.service";
import type { Tool } from "@/modules/connectors/types/connector.types";
import {
  BUILTIN_NAMESPACES,
  CODEMODE_MESSAGES,
  CODEMODE_METHODS,
  CODEMODE_SEARCH_MAX,
  CODEMODE_TRACKED_TOOLS,
  EVERYDAY_METHODS,
  EXECUTE_EXAMPLE,
  EXECUTE_INTRO,
  EXECUTE_WRITE_INTRO,
  METHOD_INDEX_INTRO,
  NO_SOURCES_LINE,
  RUNELAY_METHODS,
  SOURCE_STATUS_LINES,
  TYPE_DECLARATIONS,
} from "@/modules/gateway/constants/codemode.constants";
import { SEARCH_PREVIEW_LENGTH } from "@/modules/gateway/constants/gateway.constants";
import { trackedMethod } from "@/modules/gateway/services/runelay-namespace";
import { loadSourceContexts, rankByQuery } from "@/modules/gateway/services/search.service";
import type { CodemodeEntry, ConnectorCatalog, GatewayCaller, ToolSet } from "@/modules/gateway/types/gateway.types";
import {
  hasRequiredArgs,
  jsDoc,
  namespaceDeclaration,
  schemaToType,
  toIdentifier,
} from "@/modules/gateway/utils/schema-to-typescript";
import { listEnabledSources } from "@/modules/sources/repositories/source.repository";

type BuiltinNamespace = keyof typeof BUILTIN_NAMESPACES;

const BUILTIN_METHODS: Record<BuiltinNamespace, typeof RUNELAY_METHODS> = {
  runelay: RUNELAY_METHODS,
  codemode: CODEMODE_METHODS,
};

const builtinAccess = (mode: "read" | "write" | "secret") => ({
  readOnly: mode !== "write",
  requiresExecuteWrite: mode !== "read",
});
const connectorAccess = ({ readOnly }: Tool) => ({
  readOnly: readOnly === true,
  requiresExecuteWrite: readOnly !== true,
});
export const toolByName = (tools: Tool[], name: string) =>
  tools.find((tool) => tool.name === name) ?? tools.find((tool) => toIdentifier(tool.name) === name);
const reachableTools = (tools: Tool[]) => {
  const byId = new Map<string, Tool>();
  for (const tool of tools) {
    const id = toIdentifier(tool.name);
    if (!byId.has(id) || id === tool.name) byId.set(id, tool);
  }
  return [...byId.values()];
};
const BUILTIN_ENTRIES: CodemodeEntry[] = Object.entries(BUILTIN_METHODS).flatMap(([namespace, methods]) =>
  Object.entries(methods).map(([name, { description, mode }]) => ({
    path: `${namespace}.${name}`,
    description,
    ...builtinAccess(mode),
  })),
);

const isBuiltin = (name: string): name is BuiltinNamespace => Object.hasOwn(BUILTIN_NAMESPACES, name);

const builtinDeclaration = (namespace: BuiltinNamespace, only?: string[]) =>
  namespaceDeclaration(
    namespace,
    Object.entries(BUILTIN_METHODS[namespace])
      .filter(([name]) => !only || only.includes(name))
      .map(([name, { description, signature }]) => `${jsDoc(description, "  ")}  ${name}${signature};`),
  );

const toolDeclaration = ({ name, description, inputSchema }: Tool) =>
  `${jsDoc(description, "  ")}  ${toIdentifier(name)}(args${hasRequiredArgs(inputSchema) ? "" : "?"}: ${schemaToType(inputSchema, "  ")}): Result;`;

const typesUsedBy = (text: string, known: string[] = []): string[] =>
  Object.entries(TYPE_DECLARATIONS).reduce(
    (found, [name, declaration]) =>
      found.includes(name) || !new RegExp(`\\b${name}\\b`).test(text)
        ? found
        : typesUsedBy(declaration, [...found, name]),
    known,
  );

const withTypes = (declaration: string) => {
  const used = typesUsedBy(declaration);
  const types = Object.entries(TYPE_DECLARATIONS).flatMap(([name, type]) => (used.includes(name) ? [type] : []));
  return [...types, declaration].join("\n");
};

const describedTypes = (
  declaration: string,
  entries: Pick<CodemodeEntry, "path" | "readOnly" | "requiresExecuteWrite">[],
  single: boolean,
) => {
  const methods = entries.map(({ path, readOnly, requiresExecuteWrite }) => ({ path, readOnly, requiresExecuteWrite }));
  return ok({
    types: withTypes(declaration),
    ...(single && methods[0]
      ? { readOnly: methods[0].readOnly, requiresExecuteWrite: methods[0].requiresExecuteWrite }
      : { methods }),
  });
};

const methodIndex = () => {
  const others = Object.entries(RUNELAY_METHODS).filter(([name]) => !EVERYDAY_METHODS.includes(name));
  const namesOf = (write: boolean) =>
    others
      .filter(([, { mode }]) => (mode !== "read") === write)
      .map(([name]) => name)
      .join(", ");
  return `${METHOD_INDEX_INTRO}\n- in execute: ${namesOf(false)}\n- only inside execute_write: ${namesOf(true)}`;
};

export const connectorSources = <T extends { name: string }>(sources: T[]) =>
  sources.filter(({ name }) => !isBuiltin(name));

export const codemodeNamespace = (caller: GatewayCaller, { sources, toolsOf }: ConnectorCatalog): ToolSet => ({
  search: trackedMethod(
    caller,
    z.object({
      query: z.string().trim().min(1).max(300),
      limit: z.number().int().min(1).max(CODEMODE_SEARCH_MAX).optional(),
    }),
    () => [RESERVED_SOURCES.runelay, CODEMODE_TRACKED_TOOLS.search],
    async ({ query, limit }) => {
      const loaded = await Promise.all(
        sources
          .filter(({ status }) => status !== "needs_auth")
          .map(({ name }) => withinSearchWait({ organizationId: caller.organizationId, name }, toolsOf(name))),
      );
      const unreadable = loaded.find(({ error }) => error?.code === "STORAGE_FAILED");
      if (unreadable?.error) return unreadable;
      const connectorEntries = loaded
        .flatMap(({ data }) => reachableTools(data ?? []))
        .map((tool) => {
          const { source, name, description } = tool;
          return {
            ...connectorAccess(tool),
            source,
            path: `${toIdentifier(source)}.${toIdentifier(name)}`,
            description: description.replace(/\s+/g, " ").trim().slice(0, SEARCH_PREVIEW_LENGTH),
          };
        });
      const ranked = rankByQuery<CodemodeEntry & { source?: string }>(
        [...BUILTIN_ENTRIES, ...connectorEntries],
        ({ path, description }) => `${path} ${description}`,
        query,
        limit,
      );
      const contexts = loadSourceContexts(
        caller.organizationId,
        ranked.flatMap(({ source }) => (source ? [source] : [])),
        caller.viewerId,
      );
      if (contexts.error) return contexts;
      const described = new Set<string>();
      return ok(
        ranked.map(({ source, ...entry }): CodemodeEntry => {
          if (!source || described.has(source)) return entry;
          described.add(source);
          const context = contexts.data.get(source);
          return context ? { ...entry, context } : entry;
        }),
      );
    },
  ),
  describe: trackedMethod(
    caller,
    z.object({ path: z.string().trim().min(1) }),
    () => [RESERVED_SOURCES.runelay, CODEMODE_TRACKED_TOOLS.describe],
    async ({ path }) => {
      const [head = "", ...rest] = path.split(".");
      const method = rest.join(".") || undefined;
      if (isBuiltin(head)) {
        if (method && !Object.hasOwn(BUILTIN_METHODS[head], method)) {
          return fail("TOOL_NOT_FOUND", CODEMODE_MESSAGES.missingTool(head, method));
        }
        return describedTypes(
          builtinDeclaration(head, method ? [method] : undefined),
          BUILTIN_ENTRIES.filter((e) => (method ? e.path === path : e.path.startsWith(head + "."))),
          Boolean(method),
        );
      }
      const source = sources.find(({ name }) => name === head || toIdentifier(name) === head);
      if (!source) return fail("TOOL_NOT_FOUND", CODEMODE_MESSAGES.missingNamespace(head));
      const tools = await toolsOf(source.name);
      if (tools.error) return tools;
      const selected = method ? toolByName(tools.data, method) : undefined;
      const matching = method ? (selected ? [selected] : []) : reachableTools(tools.data);
      if (method && matching.length === 0) return fail("TOOL_NOT_FOUND", CODEMODE_MESSAGES.missingTool(head, method));
      return describedTypes(
        namespaceDeclaration(toIdentifier(source.name), matching.map(toolDeclaration)),
        matching.map((t) => ({ path: toIdentifier(t.source) + "." + toIdentifier(t.name), ...connectorAccess(t) })),
        Boolean(method),
      );
    },
  ),
});

const namespaceLines = ({ organizationId, viewerId }: GatewayCaller) => {
  const listed = listEnabledSources(organizationId, viewerId);
  const sourceLines = connectorSources(listed.data ?? []).map(
    ({ name, status, toolCount }) =>
      `- ${toIdentifier(name)}: ${SOURCE_STATUS_LINES[status]}${status === "ok" ? `, ${toolCount} tools` : ""}`,
  );
  const namespaces = [
    ...Object.entries(BUILTIN_NAMESPACES).map(([name, line]) => `- ${name}: ${line}`),
    ...(sourceLines.length ? sourceLines : [NO_SOURCES_LINE]),
  ];
  return `Namespaces (globals, also under tools.<name>; account status and tool counts are the last known):\n${namespaces.join("\n")}`;
};

export const executeDescriptions = (caller: GatewayCaller) => {
  const namespaces = namespaceLines(caller);
  return {
    execute: [
      EXECUTE_INTRO,
      namespaces,
      withTypes(`${builtinDeclaration("runelay", EVERYDAY_METHODS)}\n${builtinDeclaration("codemode")}`),
      methodIndex(),
      `Example:\n${EXECUTE_EXAMPLE}`,
    ].join("\n\n"),
    executeWrite: `${EXECUTE_WRITE_INTRO}\n\n${namespaces}`,
  };
};
