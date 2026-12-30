import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import type { PolicyView } from "@runelay/shared";
import { environmentManager } from "@tanstack/react-query";
import { button, click, openPanel, restoreGlobals, submitForm, text, type } from "@/modules/drafts/__tests__/panel-dom";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { PolicyForm } = await import("../policy-form");

const policy: PolicyView = {
  id: "p1",
  name: "Review",
  source: "bank",
  tool: "transfer*",
  action: "approve",
  enabled: true,
  memberIds: ["m1"],
  conditions: [{ path: "amount", op: "gt", value: 10 }],
  position: 0,
  createdBy: null,
  createdAt: "",
  updatedAt: "",
};

const members = [
  { kind: "member", id: "m1", userId: "u1", name: "Ana", email: "one@example.test" },
  { kind: "member", id: "m2", userId: "u2", name: "Ana", email: "two@example.test" },
];

let panel: Awaited<ReturnType<typeof openPanel>>;
let writes: unknown[];
const open = async (existing?: PolicyView, manageMembers = true) => {
  const permissions = manageMembers ? ["policies.manage", "members.manage"] : ["policies.manage"];
  panel = await openPanel(
    () => <PolicyForm policy={existing} onDone={() => {}} />,
    (client) =>
      client.setQueryData(meQuery.queryKey, Object.assign(Object.create(null), { organization: { permissions } })),
    (path, method, body) => {
      if (method !== "GET") {
        writes.push(body);
        return policy;
      }
      return path === "/organizations/members?status=member" ? members : [];
    },
  );
};

beforeEach(() => {
  environmentManager.setIsServer(() => false);
  writes = [];
});
afterEach(() => panel.close());
afterAll(restoreGlobals);

test("creates a policy for multiple members without loading agent settings", async () => {
  await open();
  expect(text()).toContain("all members");
  await type(document.querySelector<HTMLInputElement>("form input"), "Review");
  await click("Ana, one@example.test");
  await click("Ana, two@example.test");
  await submitForm();
  expect(writes).toMatchObject([{ name: "Review", memberIds: ["m1", "m2"] }]);
  expect(panel.requests).toContain("POST /policies");
  expect(panel.requests.some((path) => path.includes("agent-settings"))).toBe(false);
});

test("restores the selection and only clears it on an explicit edit", async () => {
  await open(policy);
  expect(button("Ana, one@example.test").getAttribute("aria-checked")).toBe("true");
  expect(button("Ana, two@example.test").getAttribute("aria-checked")).toBe("false");
  await click("Ana, one@example.test");
  await submitForm();
  expect(panel.requests).toContain("PATCH /policies/p1");
  expect(writes).toMatchObject([{ memberIds: [], conditions: policy.conditions, source: "bank", tool: "transfer*" }]);
});

test("never requests team data or clears hidden targets on edit", async () => {
  await open({ ...policy, memberIds: null }, false);
  expect(text()).toContain("specific members");
  expect(panel.requests.some((path) => path.includes("/organizations/members"))).toBe(false);
  await submitForm();
  expect(writes).toHaveLength(1);
  expect(writes[0]).not.toHaveProperty("memberIds");
});

test("does not infer everyone from a missing member", async () => {
  await open({ ...policy, memberIds: ["former"] });
  expect(text()).toContain("left the team");
  await submitForm();
  expect(writes).toHaveLength(1);
  expect(writes[0]).not.toHaveProperty("memberIds");
});
