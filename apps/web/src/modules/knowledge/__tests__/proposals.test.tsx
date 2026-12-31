/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { KnowledgeProposal, TeamPermission } from "@runelay/shared";
import { act, useState } from "react";
import { button, click, openPanel, restoreGlobals, text, type, wait } from "@/modules/drafts/__tests__/panel-dom";
import type { ProposalSearch } from "../proposal-search";
import { listed, meWith, pageOf, PROPOSAL, refused } from "./knowledge-fixtures";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { Proposals } = await import("../proposals");

const READ = "GET /knowledge/proposals/first";
let row: KnowledgeProposal;
let content: () => unknown;
let requireReview: boolean;
let sent: unknown[];
let panel: Awaited<ReturnType<typeof openPanel>>;

function Page() {
  const [search, setSearch] = useState<ProposalSearch>({ query: undefined, state: undefined, kind: undefined });
  return <Proposals search={search} onChange={(fields) => setSearch((current) => ({ ...current, ...fields }))} />;
}

const show = async (...permissions: TeamPermission[]) => {
  panel = await openPanel(
    () => <Page />,
    (client) => client.setQueryData(meQuery.queryKey, meWith(permissions)),
    (path, method, body) => {
      if (method !== "GET") {
        sent.push(body);
        return { ...row, state: "approved", canReview: false };
      }
      if (path === "/knowledge/capabilities") return { requireReview, canReview: true, canManage: true };
      if (path === "/knowledge/proposals/first") return content();
      if (path.startsWith("/knowledge/proposals?")) return pageOf([listed(row)]);
      return [];
    },
  );
};
const open = async () => {
  const trigger = [...document.querySelectorAll<HTMLButtonElement>("button")].find((node) =>
    node.textContent?.includes(row.title),
  );
  await act(() => trigger?.click());
  await wait(20);
};
const offered = (label: string) => {
  try {
    return button(label);
  } catch {
    return undefined;
  }
};

beforeEach(() => {
  row = PROPOSAL;
  content = () => row;
  requireReview = false;
  sent = [];
});
afterEach(() => panel.close());
afterAll(restoreGlobals);

describe("reviewing a proposal", () => {
  test("asks for the text only when it opens and compares it with the current one", async () => {
    await show("memories.write", "knowledge.review");
    expect(panel.requests).not.toContain(READ);
    expect(text()).not.toContain(row.body);
    await open();
    expect(panel.requests).toContain(READ);
    expect(text()).toContain("One reminder");
    expect(text()).toContain("Two reminders");
  });

  test("decides on the version that was read", async () => {
    const read = { ...PROPOSAL, updatedAt: "2026-12-12T10:00:00.000Z" };
    content = () => read;
    await show("memories.write", "knowledge.review");
    await open();
    await click("Approve and publish");
    expect(sent).toEqual([{ action: "approve", updatedAt: read.updatedAt }]);
  });

  test("the author never sees the decision, even if the server said they could review", async () => {
    row = { ...PROPOSAL, authorId: "bia" };
    await show("memories.write", "knowledge.review");
    await open();
    expect(offered("Approve and publish")).toBeUndefined();
    expect(offered("Reject")).toBeUndefined();
  });

  test("who has no review permission or cannot write that kind only reads it", async () => {
    for (const permissions of [["memories.write"], ["skills.write", "knowledge.review"]] as TeamPermission[][]) {
      await show(...permissions);
      await open();
      expect(text()).toContain("One reminder");
      expect(offered("Approve and publish")).toBeUndefined();
      await panel.close();
    }
    await show();
  });

  test("a hidden original can be rejected but not approved, and its text is not shown", async () => {
    row = { ...PROPOSAL, before: { name: "Private heading", body: "Private source", revision: 2, redacted: true } };
    await show("memories.write", "knowledge.review");
    await open();
    expect(text()).not.toContain("Private heading");
    expect(text()).not.toContain("Private source");
    expect(button("Approve and publish").disabled).toBe(true);
    expect(button("Reject").disabled).toBe(false);
  });

  test("a proposal out of reach shows no text and cannot be decided", async () => {
    content = () => refused("NOT_FOUND");
    await show("memories.write", "knowledge.review");
    await open();
    expect(text()).not.toContain("One reminder");
    expect(button("Approve and publish").disabled).toBe(true);
  });
});

describe("the queue", () => {
  test("sends the search to the server", async () => {
    await show();
    await type(document.querySelector<HTMLInputElement>('input[type="search"]'), "unlisted");
    await wait(330);
    expect(panel.requests.at(-1)).toStartWith("GET /knowledge/proposals?");
    expect(panel.requests.at(-1)).toContain("q=unlisted");
    expect(panel.requests.at(-1)).toContain("cursor=0");
  });

  test("offers new proposals only with required review, and the setting only to who runs the organization", async () => {
    await show("memories.write");
    expect(offered("Propose new content")).toBeUndefined();
    expect(offered("Review settings")).toBeUndefined();
    await panel.close();
    requireReview = true;
    await show("memories.write", "organization.settings");
    expect(offered("Propose new content")).toBeDefined();
    expect(offered("Review settings")).toBeDefined();
  });
});
