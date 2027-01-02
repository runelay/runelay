/// <reference types="bun" />
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { MemoryFolderView, MeView, SkillView, TeamPermission, Visibility } from "@runelay/shared";
import type { QueryClient } from "@tanstack/react-query";
import { act, useState } from "react";
import { click, openPanel, pickOption, restoreGlobals, text, wait } from "@/modules/drafts/__tests__/panel-dom";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { memoryFoldersQuery } = await import("@/modules/memory/api/memory-folders.api");
const { skillQuery } = await import("@/modules/skills/api/skills.api");
const { skillReachKey } = await import("@/modules/skills/utils/skill-reach");
const { useSuspenseQuery } = await import("@tanstack/react-query");
const { SkillAudience } = await import("../skill-audience");
const { SkillList } = await import("../skill-list");
const { SkillVisibilityRow } = await import("../skill-visibility-row");

const SKILL: SkillView = {
  slug: "follow-exchange",
  name: "Follow exchange",
  description: "How to follow an exchange",
  enabled: true,
  fileCount: 0,
  visibility: "private",
  folderId: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
  body: "Ask first.",
  files: [],
  receivedFrom: null,
};

const OPS: MemoryFolderView = {
  id: "ops",
  name: "Operations",
  color: "blue",
  image: null,
  parentId: null,
  position: 0,
  roleIds: ["support"],
  memoryCount: 0,
  skillCount: 1,
};

const meWith = (permissions: TeamPermission[]): MeView => ({
  user: { id: "u1", name: "Bia", email: "bia@one.test", image: null },
  organization: { id: "o1", name: "Workshop", slug: "workshop", logo: null, role: "member", permissions },
  organizations: [],
});

const seedWith =
  (...permissions: TeamPermission[]) =>
  (client: QueryClient) => {
    client.setQueryData(meQuery.queryKey, meWith(permissions));
    client.setQueryData(skillQuery(SKILL.slug).queryKey, SKILL);
  };

const answer = (path: string, method: string, body: unknown) => {
  if (path === "/skills/follow-exchange" && method === "PATCH") return { ...SKILL, ...Object(body) };
  if (path.startsWith("/skills?")) return { items: [], total: 0, nextCursor: null };
  return [];
};

function VisibilityPage() {
  const { data } = useSuspenseQuery(skillQuery(SKILL.slug));
  return <SkillVisibilityRow skill={data} />;
}

function AudiencePage() {
  const [visibility, setVisibility] = useState<Visibility>("shared");
  return <SkillAudience value={visibility} onChange={setVisibility} />;
}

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

describe("skill visibility", () => {
  test("asks before sharing when the role cannot make it private again", async () => {
    panel = await openPanel(() => <VisibilityPage />, seedWith("skills.write"), answer);
    await pickOption("Only me", "Team");
    expect(text()).toContain("Share Follow exchange with the team?");
    expect(text()).toContain("your role can't make it private again");
    expect(writes()).toEqual([]);
    await click("Cancel");
    await wait(400);
    expect(writes()).toEqual([]);
    await pickOption("Only me", "Team");
    await click("Share");
    expect(writes()).toEqual(["PATCH /skills/follow-exchange"]);
  });

  test("names the restricted folder when asking to share", async () => {
    panel = await openPanel(
      () => <VisibilityPage />,
      (client) => {
        seedWith("skills.write")(client);
        client.setQueryData(skillQuery(SKILL.slug).queryKey, { ...SKILL, folderId: "ops" });
        client.setQueryData(memoryFoldersQuery.queryKey, [OPS]);
      },
      answer,
    );
    await pickOption("Only me", "Team");
    expect(text()).toContain("Share Follow exchange with everyone who can see Operations?");
    expect(text()).not.toContain("with the team?");
  });

  test("shares at once when it can be undone", async () => {
    panel = await openPanel(() => <VisibilityPage />, seedWith("skills.write", "skills.delete"), answer);
    await pickOption("Only me", "Team");
    expect(text()).not.toContain("Share Follow exchange with the team?");
    expect(writes()).toEqual(["PATCH /skills/follow-exchange"]);
  });
});

describe("adding a skill", () => {
  test("tells the audience before importing and warns when sharing cannot be undone", async () => {
    panel = await openPanel(() => <AudiencePage />, seedWith("skills.write"), answer);
    expect(text()).toContain("The whole team sees it");
    expect(text()).toContain("Your role can't make it private later");
    await choose("Only me");
    expect(text()).toContain("Only you see it");
    expect(text()).not.toContain("The whole team sees it");
  });

  test("leaves the warning out for who can make it private again", async () => {
    panel = await openPanel(() => <AudiencePage />, seedWith("skills.write", "skills.delete"), answer);
    expect(text()).toContain("The whole team sees it");
    expect(text()).not.toContain("Your role can't make it private later");
    expect(skillReachKey("shared", false)).toBe("skills.add.reach.sharedLocked");
    expect(skillReachKey("private", false)).toBe("skills.add.reach.private");
  });

  test("the empty list names the link and the file ways of adding", async () => {
    panel = await openPanel(
      () => <SkillList query="" onStopSelecting={() => undefined} onClearFilters={() => undefined} />,
      seedWith("skills.write"),
      answer,
    );
    expect(text()).toContain("by link");
    expect(text()).toContain("Markdown or TXT file");
  });
});
