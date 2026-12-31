/// <reference types="bun" />
import { afterAll, afterEach, expect, test } from "bun:test";
import type { ReactNode } from "react";
import { openPanel, restoreGlobals, text, type } from "@/modules/drafts/__tests__/panel-dom";
import { PREVIEW_ACTIVITY, PREVIEW_SOURCES } from "@/modules/overview/constants/overview-preview.constants";

const { OverviewDashboard } = await import("../overview-dashboard");
const { SavedMemoriesWidget } = await import("../saved-memories-widget");

const daily = Array.from({ length: 30 }, (_, index) => ({
  day: `2026-12-${String(index + 1).padStart(2, "0")}`,
  count: index === 6 ? 3 : 0,
}));
let panel: Awaited<ReturnType<typeof openPanel>>;

const show = async (page: ReactNode) => {
  panel = await openPanel(
    () => page,
    () => undefined,
    () => [],
  );
};
const showDashboard = (total: number) =>
  show(
    <OverviewDashboard
      activity={{ ...PREVIEW_ACTIVITY, calls: 0, savedMemories: { total, daily } }}
      sources={PREVIEW_SOURCES}
    />,
  );

afterEach(() => panel.close());
afterAll(restoreGlobals);

test("the chart tells how many memories were saved on each day, including the empty ones", async () => {
  await show(<SavedMemoriesWidget total={12} daily={daily} />);
  expect(text()).toContain("Current total");
  expect(text()).toContain("12");
  expect(text()).toContain("Saved per day over the last 30 days");
  const day = () => document.querySelector<HTMLInputElement>('input[type="range"]');
  await type(day(), "6");
  expect(day()?.getAttribute("aria-valuetext")).toEndWith("3 memories saved");
  await type(day(), "0");
  expect(day()?.getAttribute("aria-valuetext")).toEndWith("0 memories saved");
});

test("the overview shows saved memories in place of the error rate, even before the first call", async () => {
  await showDashboard(47);
  expect(text()).toContain("47");
  expect(text()).toContain("Saved per day over the last 30 days");
  expect(text()).not.toContain("Error rate");
  expect(document.querySelector("[inert]")).toBeNull();
});

test("a workspace without calls and memories keeps the onboarding", async () => {
  await showDashboard(0);
  expect(document.querySelector("[inert]")).not.toBeNull();
});
