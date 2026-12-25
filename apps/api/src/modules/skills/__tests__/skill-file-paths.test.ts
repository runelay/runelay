import { beforeAll, describe, expect, test } from "bun:test";
import { isSkillFilePath, type SkillExportView, type SkillFileView, type SkillView } from "@runelay/shared";
import { db } from "@/db/connection";
import { runAgent } from "../../../../test/agent-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";

const REFUSED = [
  "",
  "/etc/passwd",
  "a//b.md",
  "a/",
  "./SKILL.md",
  "scripts/./run.sh",
  "scripts/../../run.sh",
  "SKILL.md",
  "skill.md",
  "Skill.MD",
  "SKILL.md/",
  "SKILL.md.",
  "SKILL.md ",
  "SKILL.md::$DATA",
  "SKILL.md/x",
  "SK\u200bILL.md",
  "ＳＫＩＬＬ.md",
  "a\\..\\b",
  ".. /x",
];
const ACCEPTED = ["run.sh", "docs/SKILL.md", "docs/skill.md.bak", ".hidden/x", "a b/c d.md", "SKILL.md.txt", "ação.md"];

let owner: TestAccount;
let key: string;

const post = (path: string, json: unknown, method = "POST") =>
  call(`/v1/skills${path}`, { method, cookie: owner.cookie, json });
const skill = (slug: string, paths: string[]) => ({
  slug,
  name: slug,
  body: "x",
  files: paths.map((path) => ({ path, content: "evil" })),
});

beforeAll(async () => {
  owner = await signUp("Skill Paths");
  key = (await createApiKey(owner, "agent")).key;
  expect((await post("", skill("base", ["run.sh"]))).status).toBe(201);
});

describe("extra file paths", () => {
  test("refuse empty and dot segments and every spelling of the entry file", () => {
    expect(REFUSED.filter(isSkillFilePath)).toEqual([]);
    expect(ACCEPTED.filter((path) => !isSkillFilePath(path))).toEqual([]);
  });

  test("create, update and the agent tool answer INVALID_INPUT", async () => {
    for (const path of ["./SKILL.md", "skill.md", "a//b"]) {
      expect((await post("", skill("refused", [path]))).status).toBe(400);
      expect((await post("/base", { files: [{ path, content: "evil" }] }, "PATCH")).status).toBe(400);
      const written = await runAgent(
        { organizationId: owner.organizationId, apiKeyId: null, viewerId: owner.userId },
        `runelay.write_skill_file({ slug: "base", path: ${JSON.stringify(path)}, content: "evil" })`,
      );
      expect(written.error?.code).toBe("INVALID_INPUT");
    }
    const { data } = await body<SkillView>(await call("/v1/skills/base", { bearer: key }));
    expect(data.files.map(({ path }) => path)).toEqual(["run.sh"]);
  });

  test("an import drops copies of the entry file and still refuses a traversal", async () => {
    const imported = await call("/v1/skills/import", {
      method: "POST",
      bearer: key,
      json: { skills: [skill("pushed", ["skill.md", "run.sh"])] },
    });
    expect(imported.status).toBe(200);
    const { data } = await body<SkillView>(await call("/v1/skills/pushed", { bearer: key }));
    expect(data.files.map(({ path }) => path)).toEqual(["run.sh"]);
    const refused = await post("/import", { skills: [skill("pushed-bad", ["../x"])] });
    expect(refused.status).toBe(400);
  });

  test("a stored bad path stays readable and never leaves in an export", async () => {
    db.query(
      "INSERT INTO skill_files (organization_id, skill_slug, path, content, size) VALUES (?, 'base', './SKILL.md', 'old', 3)",
    ).run(owner.organizationId);
    const file = await call("/v1/skills/base/files?path=.%2FSKILL.md", { bearer: key });
    expect((await body<SkillFileView>(file)).data.content).toBe("old");
    const exported = await call("/v1/skills/export", { method: "POST", bearer: key, json: { slugs: ["base"] } });
    expect((await body<SkillExportView[]>(exported)).data[0]?.files.map(({ path }) => path)).toEqual(["run.sh"]);
  });
});
