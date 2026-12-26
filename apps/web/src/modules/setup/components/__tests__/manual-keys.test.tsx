/// <reference types="bun" />
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { ApiKeyView, MeView, OnboardingView } from "@runelay/shared";
import type { QueryClient } from "@tanstack/react-query";
import { act } from "react";
import { button, click, openPanel, restoreGlobals, stored, text, wait } from "@/modules/drafts/__tests__/panel-dom";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { KEY_PLACEHOLDER } = await import("@/modules/setup/constants/setup.constants");
const { useManualKeys } = await import("@/modules/setup/hooks/use-manual-keys");
const { useSetupProgress } = await import("@/modules/setup/hooks/use-setup-progress");
const { ClientBranches } = await import("../client-branches");
const { KeyUsageList } = await import("../key-usage-list");
const { ManualAgentPanel } = await import("../manual-agent-panel");

const ME: MeView = {
  user: { id: "u1", name: "Marina", email: "marina@one.test", image: null },
  organization: { id: "o1", name: "Workshop", slug: "workshop", logo: null, role: "owner", permissions: [] },
  organizations: [],
};

const keyOf = (id: string, name: string, lastRequest: string | null): ApiKeyView => ({
  id,
  name,
  start: `rl_${id}`,
  createdAt: "2026-12-01T00:00:00.000Z",
  lastRequest,
  expiresAt: null,
  ownerId: "u1",
});

const onboardingWith = (...done: string[]): OnboardingView => ({
  steps: (["source", "api_key", "agent"] as const).map((id) => ({ id, label: id, to: "/", done: done.includes(id) })),
  completed: done.length,
  total: 3,
});

const SECRET = "rl_live_secret_value";
const server = { created: 0, failNext: false, own: [] as ApiKeyView[], onboarding: onboardingWith() };

const answer = async (path: string, method: string, body: unknown) => {
  if (path === "/api-keys" && method === "POST") {
    await Bun.sleep(15);
    if (server.failNext) {
      server.failNext = false;
      throw new Error("offline");
    }
    server.created += 1;
    return { ...keyOf(`k${server.created}`, Object(body).name, null), key: `${SECRET}_${server.created}` };
  }
  if (path === "/api-keys?owner=me") return server.own;
  if (path === "/api-keys") return [keyOf("other", "Claude Code", "2026-12-20T10:00:00.000Z")];
  if (path === "/onboarding") return server.onboarding;
  if (path.startsWith("/sources")) return [];
  return null;
};

const seed = (client: QueryClient) => client.setQueryData(meQuery.queryKey, ME);

function BranchesPage() {
  return <ClientBranches manualKeys={useManualKeys()} />;
}

function ProgressPage() {
  const { steps, usedKeys } = useSetupProgress(ME.organization.id);
  return (
    <p>
      {steps.map((step) => `${step.id}:${step.done ? "done" : "open"}`).join(" ")} used:{usedKeys.join(",")}
    </p>
  );
}

let panel: Awaited<ReturnType<typeof openPanel>>;
afterEach(async () => {
  await panel.close();
  server.created = 0;
  server.failNext = false;
  server.own = [];
  server.onboarding = onboardingWith();
});
afterAll(restoreGlobals);

const posts = () => panel.requests.filter((request) => request === "POST /api-keys");
const pick = (client: string) => click(client);

describe("manual setup by client", () => {
  test("choosing a client shows the instructions with a placeholder and creates no key", async () => {
    panel = await openPanel(() => <BranchesPage />, seed, answer);
    await pick("Claude Code");
    await pick("Codex");
    await pick("Claude Code");
    expect(posts()).toEqual([]);
    expect(text()).toContain(`Bearer ${KEY_PLACEHOLDER}`);
    expect(text()).toContain("No key was created");
    expect(button("Generate Claude Code key")).toBeDefined();
  });

  test("a double click on the button creates a single key and keeps it while the guide is open", async () => {
    panel = await openPanel(() => <BranchesPage />, seed, answer);
    await pick("Claude Code");
    const generate = button("Generate Claude Code key");
    await act(() => {
      generate.click();
      generate.click();
    });
    await wait(40);
    expect(posts()).toEqual(["POST /api-keys"]);
    expect(text()).toContain("This key belongs to Claude Code alone");
    expect(text()).not.toContain(KEY_PLACEHOLDER);
    await pick("Codex");
    expect(text()).toContain(KEY_PLACEHOLDER);
    await pick("Claude Code");
    await wait(20);
    expect(text()).toContain("This key belongs to Claude Code alone");
    expect(posts()).toEqual(["POST /api-keys"]);
    expect(stored()).not.toContain(SECRET);
  });

  test("a failure says no key was created and the next click tries again", async () => {
    server.failNext = true;
    panel = await openPanel(() => <BranchesPage />, seed, answer);
    await pick("Cursor");
    await click("Generate Cursor key");
    await wait(40);
    expect(text()).toContain("Couldn't generate the key");
    expect(text()).toContain(KEY_PLACEHOLDER);
    await click("Generate Cursor key");
    await wait(40);
    expect(posts()).toHaveLength(2);
    expect(server.created).toBe(1);
    expect(text()).toContain("This key belongs to Cursor alone");
  });

  test("the panel for another agent also creates one key for two submits", async () => {
    panel = await openPanel(() => <ManualAgentPanel />, seed, answer);
    await click("My agent isn't listed");
    const form = document.querySelector("form");
    await act(() => {
      form?.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
      form?.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    });
    await wait(40);
    expect(posts()).toEqual(["POST /api-keys"]);
  });
});

describe("key use in the guide", () => {
  test("lists only the person's own keys and tells use apart from name", async () => {
    server.own = [keyOf("mine", "Codex · Logistics", null)];
    panel = await openPanel(() => <KeyUsageList />, seed, answer);
    expect(panel.requests).toContain("GET /api-keys?owner=me");
    expect(panel.requests).not.toContain("GET /api-keys");
    expect(text()).toContain("None of your keys has been used yet");
    expect(text()).toContain("Key Codex · Logistics");
    expect(text()).toContain("Not used yet");
    expect(text()).not.toContain("is using runelay");
    expect(text()).not.toContain("Claude Code");
  });

  test("steps follow the person's own keys and the connections that are really available", async () => {
    server.own = [keyOf("mine", "Claude Code", null)];
    panel = await openPanel(() => <ProgressPage />, seed, answer);
    expect(text()).toContain("agents:open");
    expect(text()).toContain("accounts:open");
    expect(text()).toContain("used:");
    await panel.close();
    server.own = [keyOf("mine", "Claude Code", "2026-12-20T10:00:00.000Z")];
    server.onboarding = onboardingWith("source", "api_key");
    panel = await openPanel(() => <ProgressPage />, seed, answer);
    expect(text()).toContain("agents:done");
    expect(text()).toContain("accounts:done");
    expect(text()).toContain("used:Claude Code");
    expect(panel.requests).not.toContain("GET /api-keys");
  });
});
