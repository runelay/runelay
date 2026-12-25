import { beforeAll, expect, test } from "bun:test";
import type { ActivityCallView, Page } from "@runelay/shared";
import { db } from "@/db/connection";
import { MIGRATIONS } from "@/db/schema";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import {
  deleteSource,
  renameSource,
  updateSourceOwner,
  updateSourcesOwner,
  upsertSource,
} from "@/modules/sources/repositories/source.repository";
import { body, call, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let teammate: TestAccount;

const key = (name: string) => ({ organizationId: owner.organizationId, name });

const connect = (name: string, ownerId: string | null) => {
  upsertSource(owner.organizationId, { name, config: { kind: "google", services: ["gmail"] } });
  updateSourceOwner(key(name), ownerId);
  recordToolCall({
    organizationId: owner.organizationId,
    apiKeyId: null,
    callerUserId: owner.userId,
    source: name,
    tool: "send_email",
    ok: true,
    durationMs: 1,
  });
};

const sees = async (account: TestAccount, name: string) =>
  (
    await body<Page<ActivityCallView>>(await call("/v1/activity/calls?limit=100", { cookie: account.cookie }))
  ).data.items.some(({ source }) => source === name);

beforeAll(async () => {
  owner = await signUp("Private Calls Owner");
  teammate = await joinTeam(owner, "Private Calls Teammate");
});

test("calls of a private connection stay private after it is deleted or renamed", async () => {
  connect("crm_gone", owner.userId);
  deleteSource(key("crm_gone"));
  connect("crm_old", owner.userId);
  renameSource(key("crm_old"), "crm_new");
  deleteSource(key("crm_new"));
  for (const name of ["crm_gone", "crm_new"]) {
    expect(await sees(teammate, name)).toBe(false);
    expect(await sees(owner, name)).toBe(true);
  }
});

test("a shared connection's calls stay visible, and sharing a private one releases its calls", async () => {
  connect("crm_team", null);
  connect("crm_one", owner.userId);
  connect("crm_many", owner.userId);
  updateSourceOwner(key("crm_one"), null);
  updateSourcesOwner(owner.organizationId, ["crm_many"], null, owner.userId);
  for (const name of ["crm_team", "crm_one", "crm_many"]) expect(await sees(teammate, name)).toBe(true);
});

test("the migration marks the calls recorded before it", async () => {
  connect("crm_legacy", owner.userId);
  db.query("UPDATE tool_calls SET private_owner_id = NULL WHERE source = 'crm_legacy'").run();
  const migration = MIGRATIONS.find((sql) => sql.includes("SELECT s.owner_user_id FROM sources s")) ?? "";
  db.run(migration);
  deleteSource(key("crm_legacy"));
  expect(await sees(teammate, "crm_legacy")).toBe(false);
});
