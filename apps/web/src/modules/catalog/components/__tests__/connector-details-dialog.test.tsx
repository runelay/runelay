/// <reference types="bun" />
import { afterAll, afterEach, expect, test } from "bun:test";
import type { CatalogAuth, CatalogConnectorView } from "@runelay/shared";
import { button, click, openPanel, restoreGlobals, text } from "@/modules/drafts/__tests__/panel-dom";

const { ConnectorDetailsDialog } = await import("../connector-details-dialog");

const connectorWith = (auth: CatalogAuth): CatalogConnectorView => ({
  id: "acme",
  name: "Acme",
  description: "Plans and tasks.",
  url: "https://acme.example/mcp",
  icon: null,
  artwork: null,
  auth,
  tokenUrl: null,
  category: null,
  origin: "official",
  homepage: null,
  tokenAlternative: false,
  featured: false,
  installed: false,
  sourceName: null,
  status: null,
});

let panel: Awaited<ReturnType<typeof openPanel>>;
let connects = 0;

const open = async (auth: CatalogAuth, disabled = false) => {
  connects = 0;
  panel = await openPanel(
    () => (
      <ConnectorDetailsDialog
        connector={connectorWith(auth)}
        open
        disabled={disabled}
        onOpenChange={() => {}}
        onConnect={() => connects++}
      />
    ),
    () => {},
    () => null,
  );
};

const arrow = () => button("Connect").querySelector("svg")?.innerHTML;

afterEach(() => panel.close());
afterAll(restoreGlobals);

test.each([
  ["oauth", "You'll authorize access with your Acme account."],
  ["api_key", "You'll enter your access details in the next step."],
  ["none", "No sign-in needed."],
] as const)("explains what comes next for %s and connects on click", async (auth, hint) => {
  await open(auth);
  expect(text()).toContain("Plans and tasks.");
  expect(text()).toContain(hint);
  expect(Boolean(arrow())).toBe(auth !== "none");
  await click("Connect");
  expect(connects).toBe(1);
  expect(panel.requests).toEqual([]);
});

test("points out of the panel only when the sign-in opens elsewhere", async () => {
  await open("oauth");
  const outward = arrow();
  await panel.close();
  await open("api_key");
  expect(arrow()).not.toBe(outward);
});

test("does not connect while another install is running", async () => {
  await open("oauth", true);
  expect(button("Connect").disabled).toBe(true);
  await click("Connect");
  expect(connects).toBe(0);
});
