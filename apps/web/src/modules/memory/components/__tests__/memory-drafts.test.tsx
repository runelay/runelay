/// <reference types="bun" />
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import {
  appError,
  type KnowledgeItem,
  type MemoryView,
  type MeView,
  type OrganizationView,
  type TeamPermission,
} from "@runelay/shared";
import type { QueryClient } from "@tanstack/react-query";
import { act, useState } from "react";
import {
  blocksUnload,
  button,
  click,
  openPanel,
  pickOption,
  restoreGlobals,
  submitForm,
  text,
  type,
  wait,
} from "@/modules/drafts/__tests__/panel-dom";
import type { DetailTab } from "@/modules/knowledge/detail-tab";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { memoryQuery } = await import("@/modules/memory/api/memories.api");
const { useSuspenseQuery } = await import("@tanstack/react-query");
const { beforeDraftLoss } = await import("@/modules/drafts/stores/draft-loss.store");
const { useSwitchOrganization } = await import("@/modules/organizations/hooks/use-switch-organization");
const { CreateMemoryDialog } = await import("../create-memory-dialog");
const { MemoryBulkBar } = await import("../memory-bulk-bar");
const { MemoryDetail } = await import("../memory-detail");
const { MemoryEditor } = await import("../memory-editor");
const { MemoryVisibilityRow } = await import("../memory-visibility-row");

const MEMORY: MemoryView = {
  slug: "returns",
  name: "Returns",
  description: "How to handle returns",
  type: "project",
  pinned: false,
  linkCount: 0,
  backlinkCount: 0,
  visibility: "private",
  folderId: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
  body: "Ask first.",
  links: [],
  backlinks: [],
  brokenLinks: [],
  receivedFrom: null,
};

const ORGANIZATION: OrganizationView = { id: "o1", name: "Workshop", slug: "workshop", logo: null, role: "member" };

const meWith = (permissions: TeamPermission[]): MeView => ({
  user: { id: "u1", name: "Bia", email: "bia@one.test", image: null },
  organization: { ...ORGANIZATION, permissions },
  organizations: [],
});
const seedWith =
  (...permissions: TeamPermission[]) =>
  (client: QueryClient) => {
    client.setQueryData(meQuery.queryKey, meWith(permissions));
    client.setQueryData(memoryQuery(MEMORY.slug).queryKey, MEMORY);
  };
const ITEM: KnowledgeItem = {
  id: "a".repeat(32),
  kind: "memory",
  slug: MEMORY.slug,
  name: MEMORY.name,
  revision: 3,
  status: "current",
  pinned: false,
  enabled: true,
  folderId: null,
  confirmedAt: null,
  confirmedBy: null,
  validUntil: null,
  rationale: null,
  successorSlug: null,
  exceptionSlug: null,
};
const read = (path: string, requireReview = false) => {
  if (path === "/knowledge/capabilities") return { requireReview, canReview: false, canManage: false };
  if (path === "/knowledge/items/memory/returns")
    return { item: ITEM, requirements: [], responsibility: null, editorName: "Caio", editedByAgent: false };
  if (path.startsWith("/knowledge/conflicts")) return { items: [], nextCursor: null, total: 0 };
  return [];
};
const answer = (path: string, method: string, body: unknown) => {
  if (path === "/memories/returns" && method === "PATCH") return { ...MEMORY, ...Object(body) };
  if (path === "/memories" && method === "POST") return { ...MEMORY, ...Object(body) };
  if (path === "/memories/bulk/visibility") return { updated: 2 };
  return read(path);
};

function CreatePage() {
  const [open, setOpen] = useState(true);
  return <CreateMemoryDialog open={open} onOpenChange={setOpen} folders={[]} />;
}

function EditorPage() {
  const { data } = useSuspenseQuery(memoryQuery(MEMORY.slug));
  const [open, setOpen] = useState(true);
  return open && <MemoryEditor memory={data} onClose={() => setOpen(false)} />;
}

function DetailPage() {
  const { data } = useSuspenseQuery(memoryQuery(MEMORY.slug));
  const [tab, setTab] = useState<DetailTab>("content");
  return <MemoryDetail memory={data} tab={tab} onTab={setTab} />;
}

function SwitchPage() {
  const switchOrganization = useSwitchOrganization();
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          beforeDraftLoss(() => switchOrganization.mutateAsync({ ...ORGANIZATION, id: "o2", name: "Other" }))
        }
      >
        Switch
      </button>
      <EditorPage />
    </div>
  );
}

function VisibilityPage() {
  const { data } = useSuspenseQuery(memoryQuery(MEMORY.slug));
  return <MemoryVisibilityRow memory={data} />;
}

const nameField = () => document.querySelector<HTMLInputElement>("form input");
const bodyField = () => document.querySelector<HTMLTextAreaElement>("form textarea");

let panel: Awaited<ReturnType<typeof openPanel>>;
afterEach(() => panel.close());
afterAll(restoreGlobals);

const writes = () => panel.requests.filter((request) => !request.startsWith("GET"));
const choose = async (label: string) => {
  const tab = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (node) => node.textContent === label,
  );
  if (!tab) throw new Error(`tab not rendered: ${label}`);
  await act(() => tab.click());
  await wait();
};

describe("new memory", () => {
  test("tells who reads it according to the chosen visibility", async () => {
    panel = await openPanel(() => <CreatePage />, seedWith("memories.write"), answer);
    expect(text()).toContain("Every agent in the organization starts reading this memory.");
    await choose("Only me");
    expect(text()).toContain("Only you and your agents read this memory.");
    expect(text()).not.toContain("Every agent in the organization");
  });

  test("closes at once when empty and asks when something was written", async () => {
    panel = await openPanel(() => <CreatePage />, seedWith("memories.write"), answer);
    await type(nameField(), "Draft");
    await click("Close");
    expect(text()).toContain("Discard the draft?");
    await click("Keep editing");
    expect(nameField()?.value).toBe("Draft");
    await click("Close");
    await click("Discard");
    expect(document.querySelector("form")).toBeNull();
    expect(blocksUnload()).toBe(false);
  });

  test("goes to the memory after creating it without asking", async () => {
    panel = await openPanel(() => <CreatePage />, seedWith("memories.write"), answer);
    await type(nameField(), "Returns");
    await type(document.querySelectorAll<HTMLInputElement>("form input")[1] ?? null, "How to");
    await type(bodyField(), "Ask first.");
    await click("Create memory");
    await wait(20);
    expect(writes()).toEqual(["POST /memories"]);
    expect(panel.path()).toBe("/memory/returns");
    expect(text()).not.toContain("Discard the draft?");
  });
});

describe("while a new memory is being created", () => {
  const sendSlowly = async () => {
    const created = Promise.withResolvers<MemoryView>();
    panel = await openPanel(
      () => <CreatePage />,
      seedWith("memories.write"),
      (_path, method) => (method === "POST" ? created.promise : []),
    );
    await type(nameField(), "Returns");
    await type(document.querySelectorAll<HTMLInputElement>("form input")[1] ?? null, "How to");
    await type(bodyField(), "Ask first.");
    await click("Create memory");
    return created;
  };
  const locked = () => document.querySelector("form fieldset")?.hasAttribute("disabled");

  test("locks the form, ignores a second send and does not close", async () => {
    const created = await sendSlowly();
    expect(locked()).toBe(true);
    await type(bodyField(), "Late text");
    expect(bodyField()?.value).toBe("Ask first.");
    await submitForm();
    await click("Close");
    expect(text()).not.toContain("Discard the draft?");
    expect(document.querySelector("form")).not.toBeNull();
    expect(writes()).toEqual(["POST /memories"]);
    created.resolve(MEMORY);
    await wait(20);
    expect(panel.path()).toBe("/memory/returns");
  });

  test("unlocks with the text in place when it fails", async () => {
    const created = await sendSlowly();
    created.reject(new Error("offline"));
    await wait(20);
    expect(locked()).toBe(false);
    expect(bodyField()?.value).toBe("Ask first.");
    await type(bodyField(), "Ask first, again.");
    expect(bodyField()?.value).toBe("Ask first, again.");
  });

  test("does not pull the person back after they chose to leave", async () => {
    const created = await sendSlowly();
    await panel.go("/away");
    await click("Discard");
    await wait(20);
    created.resolve(MEMORY);
    await wait(20);
    expect(panel.path()).toBe("/away");
  });
});

describe("memory editor", () => {
  test("lets a clean editor go", async () => {
    panel = await openPanel(() => <EditorPage />, seedWith("memories.write"), answer);
    await panel.go("/away");
    expect(panel.path()).toBe("/away");
  });

  test("holds the navigation until the person decides", async () => {
    panel = await openPanel(() => <EditorPage />, seedWith("memories.write"), answer);
    await type(bodyField(), "Changed");
    await panel.go("/away");
    expect(panel.path()).toBe("/");
    await click("Keep editing");
    expect(panel.path()).toBe("/");
    expect(bodyField()?.value).toBe("Changed");
    await panel.go("/away");
    await click("Discard");
    await wait(20);
    expect(panel.path()).toBe("/away");
  });

  test("does not hold a sign out", async () => {
    panel = await openPanel(() => <EditorPage />, seedWith("memories.write"), answer);
    await type(bodyField(), "Changed");
    await panel.go("/login");
    expect(panel.path()).toBe("/login");
  });

  test("is free to go after saving, even when the server normalizes the text", async () => {
    panel = await openPanel(
      () => <EditorPage />,
      seedWith("memories.write"),
      (_path, method) => (method === "PATCH" ? { ...MEMORY, body: "Changed" } : []),
    );
    await type(bodyField(), "Changed  ");
    await click("Save");
    await wait(20);
    expect(bodyField()).toBeNull();
    await panel.go("/away");
    expect(panel.path()).toBe("/away");
  });

  test("sends the version it was opened with and keeps the draft when someone else saved first", async () => {
    let sent: unknown;
    const theirs = { ...MEMORY, body: "Their text", updatedAt: "2026-12-02T00:00:00.000Z" };
    panel = await openPanel(
      () => <EditorPage />,
      seedWith("memories.write"),
      (path, method, body) => {
        if (method === "PATCH") {
          sent = body;
          const error = appError("VERSION_CONFLICT");
          return Response.json({ data: null, error }, { status: error.status });
        }
        return path === "/memories/returns" ? theirs : read(path);
      },
    );
    await type(bodyField(), "Changed");
    await click("Save");
    await wait(20);
    expect(sent).toMatchObject({ body: "Changed", expectedUpdatedAt: MEMORY.updatedAt });
    expect(bodyField()?.value).toBe("Changed");
    expect(text()).toContain("Their text");
    expect(text()).toContain("Someone else changed this memory.");
    await submitForm();
    expect(writes()).toHaveLength(1);
    await click("Keep my draft");
    await submitForm();
    expect(writes()).toHaveLength(2);
    expect(sent).toMatchObject({ body: "Changed", expectedUpdatedAt: theirs.updatedAt });
  });
});

describe("required review", () => {
  const openShared = async (visibility: MemoryView["visibility"]) => {
    panel = await openPanel(
      () => <DetailPage />,
      (client) => {
        seedWith("memories.write")(client);
        client.setQueryData(memoryQuery(MEMORY.slug).queryKey, { ...MEMORY, visibility });
      },
      (path) => read(path, true),
    );
  };

  test("a shared memory can only be proposed", async () => {
    await openShared("shared");
    expect(button("Propose a change")).toBeTruthy();
    expect(() => button("Edit")).toThrow();
  });

  test("a private memory is still edited directly", async () => {
    await openShared("private");
    expect(button("Edit")).toBeTruthy();
    expect(() => button("Propose a change")).toThrow();
  });
});

describe("restoring a version", () => {
  const VERSION = { id: 1, name: "Returns", description: "Old", body: "Old text.", createdAt: MEMORY.createdAt };
  const openVersions = async (patch: () => unknown) => {
    panel = await openPanel(
      () => <DetailPage />,
      seedWith("memories.write"),
      (path, method) => {
        if (path.endsWith("/versions")) return [VERSION];
        return method === "PATCH" ? patch() : read(path);
      },
    );
    await click("Edit");
  };
  const openVersion = async () => {
    await choose("Versions");
    await act(() =>
      document
        .querySelector<HTMLButtonElement>('[role="tabpanel"][aria-label="Versions"] button[aria-expanded="false"]')
        ?.click(),
    );
    await wait();
  };
  const RESTORED = { ...MEMORY, description: "Old", body: "Old text." };

  test("shows the restored text after typing and going back to the original", async () => {
    await openVersions(() => RESTORED);
    await type(bodyField(), "Changed");
    await type(bodyField(), MEMORY.body);
    await openVersion();
    await click("Restore");
    await wait(20);
    expect(text()).not.toContain("Discard the draft?");
    expect(bodyField()?.value).toBe("Old text.");
  });

  test("asks when there is a draft and drops it only after restoring", async () => {
    await openVersions(() => RESTORED);
    await type(bodyField(), "Changed");
    await openVersion();
    await click("Restore");
    expect(text()).toContain("Discard the draft?");
    expect(writes()).toEqual([]);
    await click("Keep editing");
    expect(writes()).toEqual([]);
    expect(bodyField()?.value).toBe("Changed");
    await click("Restore");
    await click("Discard");
    await wait(20);
    expect(writes()).toEqual(["PATCH /memories/returns"]);
    expect(bodyField()?.value).toBe("Old text.");
    expect(blocksUnload()).toBe(false);
  });

  test("keeps the draft and its guard when restoring fails", async () => {
    await openVersions(() => {
      throw new Error("offline");
    });
    await type(bodyField(), "Changed");
    await openVersion();
    await click("Restore");
    await click("Discard");
    await wait(20);
    expect(bodyField()?.value).toBe("Changed");
    await panel.go("/away");
    expect(panel.path()).toBe("/");
  });

  test("keeps what was typed while the version was being restored", async () => {
    const answered = Promise.withResolvers<MemoryView>();
    await openVersions(() => answered.promise);
    await type(bodyField(), "Changed");
    await openVersion();
    await click("Restore");
    await click("Discard");
    await type(bodyField(), "Changed again");
    answered.resolve(RESTORED);
    await wait(20);
    expect(bodyField()?.value).toBe("Changed again");
    await panel.go("/away");
    expect(panel.path()).toBe("/");
  });
});

describe("switching organization", () => {
  const switched = (path: string) => {
    if (path === "/memories/returns") return MEMORY;
    if (path.includes("rganization")) return meWith([]);
    return [];
  };

  test("runs at once without a draft", async () => {
    let runs = 0;
    panel = await openPanel(() => <EditorPage />, seedWith("memories.write"), answer);
    beforeDraftLoss(() => (runs += 1));
    expect(runs).toBe(1);
  });

  test("asks before touching anything and goes on without asking twice", async () => {
    panel = await openPanel(() => <SwitchPage />, seedWith("memories.write"), switched);
    await type(bodyField(), "Changed");
    await click("Switch");
    expect(text()).toContain("Discard the draft?");
    expect(writes()).toEqual([]);
    expect(panel.client.getQueryData(meQuery.queryKey)?.organization.id).toBe("o1");
    await click("Keep editing");
    expect(writes()).toEqual([]);
    expect(bodyField()?.value).toBe("Changed");
    await click("Switch");
    await click("Discard");
    await wait(50);
    expect(writes()).toEqual(["POST /organizations/active"]);
    expect(panel.path()).toBe("/overview");
  });

  test("keeps the draft when the switch fails", async () => {
    panel = await openPanel(
      () => <SwitchPage />,
      seedWith("memories.write"),
      () => {
        throw new Error("offline");
      },
    );
    await type(bodyField(), "Changed");
    await click("Switch");
    await click("Discard");
    await wait(20);
    expect(panel.path()).toBe("/");
    expect(bodyField()?.value).toBe("Changed");
    await panel.go("/away");
    expect(panel.path()).toBe("/");
  });
});

describe("sharing a private memory", () => {
  test("asks first when the role cannot make it private again", async () => {
    panel = await openPanel(() => <VisibilityPage />, seedWith("memories.write"), answer);
    await pickOption("Only me", "Team");
    expect(text()).toContain("Share Returns with the team?");
    expect(writes()).toEqual([]);
    await click("Cancel");
    await wait(400);
    expect(writes()).toEqual([]);
    await pickOption("Only me", "Team");
    await click("Share");
    expect(writes()).toEqual(["PATCH /memories/returns"]);
  });

  test("shares at once when it can be undone", async () => {
    panel = await openPanel(() => <VisibilityPage />, seedWith("memories.write", "memories.delete"), answer);
    await pickOption("Only me", "Team");
    expect(text()).not.toContain("Share Returns with the team?");
    expect(writes()).toEqual(["PATCH /memories/returns"]);
  });

  test("asks first in bulk too", async () => {
    let done = 0;
    const slugs = ["a", "b"];
    const bar = (
      <MemoryBulkBar all={slugs} chosen={slugs} folders={[]} onChange={() => undefined} onDone={() => (done += 1)} />
    );
    panel = await openPanel(() => bar, seedWith("memories.write"), answer);
    const [share] = [...document.querySelectorAll<HTMLButtonElement>("button")].filter((node) =>
      node.textContent?.startsWith("Share"),
    );
    await act(() => share?.click());
    await wait();
    expect(text()).toContain("Share 2 memories with the team?");
    expect(writes()).toEqual([]);
    expect(done).toBe(0);
    await click("Share");
    expect(writes()).toEqual(["PATCH /memories/bulk/visibility"]);
    expect(done).toBe(1);
  });
});
