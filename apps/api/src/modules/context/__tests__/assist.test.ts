import { beforeEach, describe, expect, test } from "bun:test";
import type { AssistResponse } from "@runelay/shared";
import { db } from "@/db/connection";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import {
  addFolder,
  addMemory,
  addSkill,
  type Caller,
  decideOn,
  failure,
  itemOf,
  send,
} from "../../../../test/knowledge-helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;

const ask = (caller: Caller, intent: string, json: Record<string, unknown> = {}) =>
  send<AssistResponse>(caller, "POST", "/context/assist", { intent, ...json });

const answer = async (intent: string, json: Record<string, unknown> = {}) => (await ask(owner, intent, json)).data;

const slugsOf = ({ items }: AssistResponse) => items.map(({ slug }) => slug);

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("Assist Owner");
});

describe("the answer", () => {
  test("brings the excerpt and its source, or says that nothing matched", async () => {
    await addMemory(owner, "refund-policy", { name: "Refund policy", body: "Refunds are paid within ten days" });
    await addMemory(owner, "unrelated", { name: "Office plants", body: "Water the plants on monday" });
    const matched = await answer("how do refunds work?");
    expect(matched).toMatchObject({
      status: "matched",
      items: [{ kind: "memory", slug: "refund-policy", revision: 1, reason: "title" }],
    });
    expect(matched.items[0]?.snippet).toContain("ten days");
    expect(matched.excerptChars).toBeGreaterThan(0);
    expect(await answer("spaceship telescope")).toEqual({ status: "no_match", items: [], excerptChars: 0 });
    expect(await answer("?!")).toEqual({ status: "no_match", items: [], excerptChars: 0 });
  });

  test("the exact address or title wins", async () => {
    await addMemory(owner, "refund-policy", { name: "Refund policy", body: "Refunds are paid within ten days" });
    await addMemory(owner, "refund-steps", { name: "Refund steps", body: "refund policy refund policy refund" });
    expect((await answer("refund-policy")).items[0]).toMatchObject({ slug: "refund-policy", reason: "exact" });
    expect((await answer("Refund Steps")).items[0]).toMatchObject({ slug: "refund-steps", reason: "exact" });
  });

  test("asks when two current memories disagree and keeps both sides", async () => {
    await addMemory(owner, "deploy-friday", { name: "Deploy friday", body: "Always deploy the api on friday" });
    await addMemory(owner, "deploy-monday", { name: "Deploy monday", body: "Always deploy the api on monday" });
    const doubt = await answer("when do we deploy the api?");
    expect(doubt.status).toBe("ambiguous");
    expect(slugsOf(doubt).sort()).toEqual(["deploy-friday", "deploy-monday"]);
  });

  test("stays inside the size and the number of items asked", async () => {
    for (let index = 0; index < 5; index += 1) {
      await addMemory(owner, `refund-${index}`, {
        name: `Refund case ${index}`,
        description: "refund ".repeat(60),
        body: `refund case number ${index} `.repeat(200),
      });
    }
    const short = await answer("refund case", { limit: 2, maxChars: 100 });
    expect(short.items.length).toBeLessThanOrEqual(2);
    expect(short.excerptChars).toBeLessThanOrEqual(100);
    expect((await answer("refund case", { limit: 1 })).items).toHaveLength(1);
  });

  test("ignores a question without an answer and the opposite kind of service", async () => {
    await addMemory(owner, "open-question", { name: "Parking", body: "Is there parking for guests? No answer." });
    expect((await answer("parking for guests")).status).toBe("no_match");
    await addMemory(owner, "online-pickup", { name: "Ticket pickup", body: "Ticket pickup is online only" });
    expect((await answer("ticket pickup in person")).status).toBe("no_match");
    expect(slugsOf(await answer("online ticket pickup"))).toEqual(["online-pickup"]);
  });
});

describe("the status of each memory", () => {
  test("follows the replacement, even when the question uses the old words", async () => {
    await addMemory(owner, "legacy-invoice", { name: "Boleto antigo", body: "Boleto vence em cinco dias" });
    await addMemory(owner, "current-invoice", { name: "Pagamentos", body: "Tudo por transferencia" });
    await decideOn(owner, "legacy-invoice", {
      action: "supersede",
      revision: 1,
      target: "current-invoice",
      targetRevision: 1,
    });
    const found = await answer("boleto antigo");
    expect(slugsOf(found)).toEqual(["current-invoice"]);
  });

  test("leaves archived memories and disabled skills out", async () => {
    await addMemory(owner, "refund-policy", { name: "Refund policy", body: "Refunds are paid within ten days" });
    await addSkill(owner, "refund-steps", { name: "Refund steps", body: "Pay the refund" });
    await decideOn(owner, "refund-policy", { action: "archive", revision: 1 });
    expect(slugsOf(await answer("refund"))).toEqual(["refund-steps"]);
    await send(owner, "PATCH", "/skills/refund-steps", { enabled: false });
    expect((await answer("refund")).status).toBe("no_match");
  });

  test("a confirmed memory says when it was confirmed", async () => {
    await addMemory(owner, "refund-policy", { name: "Refund policy" });
    const { confirmedAt } = (await decideOn(owner, "refund-policy", { action: "confirm", revision: 1 })).data;
    expect((await answer("refund policy")).items[0]?.confirmedAt).toBe(confirmedAt);
  });
});

describe("where it looks", () => {
  let parent: string;
  let child: string;

  beforeEach(async () => {
    parent = await addFolder(owner, "Company");
    child = await addFolder(owner, "Store", { parentId: parent });
    await addMemory(owner, "company-hours", { name: "Company hours", body: "opening hours of all", folderId: parent });
    await addMemory(owner, "store-hours", { name: "Store hours", body: "opening hours here", folderId: child });
    await addSkill(owner, "hours-steps", { name: "Hours steps", body: "opening hours steps" });
  });

  test("a folder brings only its memories and a project adds the parent, loose items and skills", async () => {
    expect(slugsOf(await answer("opening hours", { folder: "Store" }))).toEqual(["store-hours"]);
    expect(slugsOf(await answer("opening hours", { folder: parent })).sort()).toEqual(["company-hours", "store-hours"]);
    expect(slugsOf(await answer("opening hours", { project: "Store", limit: 10 })).sort()).toEqual([
      "company-hours",
      "hours-steps",
      "store-hours",
    ]);
    expect(await ask(owner, "opening hours", { folder: "Absent" })).toMatchObject(
      failure(404, "MEMORY_FOLDER_NOT_FOUND"),
    );
    expect(await ask(owner, "opening hours", { folder: "Store", project: "Store" })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
  });

  test("inside the project the exception takes the place of the general memory", async () => {
    await decideOn(owner, "store-hours", {
      action: "exception",
      revision: 1,
      target: "company-hours",
      targetRevision: 1,
      until: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(slugsOf(await answer("opening hours", { project: "Store" }))).toContain("store-hours");
    expect(slugsOf(await answer("opening hours", { project: "Store" }))).not.toContain("company-hours");
    expect(slugsOf(await answer("opening hours", { project: "Company" }))).not.toContain("store-hours");
    expect(await answer("opening hours")).toMatchObject({ status: "ambiguous" });
  });

  test("an agent does not receive the notes of another agent", async () => {
    await send(owner, "POST", "/memories", {
      slug: "loose-hours",
      name: "Loose hours",
      type: "project",
      body: "opening hours loose",
    });
    const agents = await addFolder(owner, "Agentes");
    const other = await addFolder(owner, "Other bot", { parentId: agents });
    db.query("UPDATE memory_folders SET agent = 1 WHERE id = ?").run(other);
    await addMemory(owner, "bot-hours", { name: "Bot hours", body: "opening hours of the bot", folderId: other });
    const seen = slugsOf(await answer("opening hours", { agent: "Grok/QA", limit: 10 }));
    expect(seen).toContain("loose-hours");
    expect(seen).not.toContain("bot-hours");
  });
});

describe("a connection as a hint", () => {
  beforeEach(async () => {
    await addMemory(owner, "issue-rule", { name: "Triage", body: "Add the label bug to every issue" });
    const link = db.query(
      "INSERT INTO source_context (organization_id, source_name, kind, slug) VALUES (?, ?, 'memory', ?)",
    );
    db.query(
      `INSERT INTO sources (organization_id, name, config, oauth, owner_user_id)
       VALUES (?1, 'linear', '{}', '{}', NULL), (?1, 'vault', '{}', '{}', ?2)`,
    ).run(owner.organizationId, owner.userId);
    link.run(owner.organizationId, "linear", "issue-rule");
    link.run(owner.organizationId, "vault", "issue-rule");
  });

  test("raises what is linked to it, unless the connection belongs to someone else", async () => {
    const intent = "label something";
    expect((await answer(intent, { sources: ["linear"] })).items[0]).toMatchObject({ reason: "source" });
    expect((await answer(intent, { sources: ["vault"] })).items[0]).toMatchObject({ reason: "source" });
    const member = await joinTeam(owner, "Member");
    expect((await ask(member, intent, { sources: ["vault"] })).data.items[0]?.reason).not.toBe("source");
  });
});

test("a storage failure answers with a neutral error", async () => {
  await addMemory(owner, "refund-policy");
  expect((await itemOf(owner, "refund-policy")).revision).toBe(1);
  const failed = await withQueryFaultAsync(
    (sql) => sql.includes("JOIN knowledge_items k ON k.organization_id = $organization"),
    () => ask(owner, "refund policy"),
  );
  expect(failed).toMatchObject(failure(500, "STORAGE_FAILED"));
});
