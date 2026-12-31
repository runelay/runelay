/// <reference types="bun" />
import { expect, test } from "bun:test";
import { movedAddress } from "../moved-address";

const moved = (address: string) => {
  const { pathname, searchParams } = new URL(address, "https://panel.example");
  return movedAddress(pathname, Object.fromEntries(searchParams));
};

test("an old address opens its new screen with the filters and replaces the history entry", () => {
  const cases: [string, string, object][] = [
    [
      "/memory?view=timeline&query=tone&event=decision&folder=work",
      "/usage",
      { groupBy: "memory", query: "tone", days: 7, event: "decision", folder: "work" },
    ],
    ["/overview?knowledge=timeline&q=tone&days=30", "/usage", { groupBy: "memory", query: "tone", days: 30 }],
    ["/overview?knowledge=insights&days=30", "/usage", { view: "insights", days: 30 }],
    [
      "/overview?knowledge=proposals&q=tone&state=pending&kind=skill",
      "/reviews",
      { query: "tone", state: "pending", kind: "skill" },
    ],
    ["/overview?knowledge=conflicts&q=tone", "/memory", { view: "conflicts", query: "tone" }],
    ["/overview?knowledge=network", "/memory", { view: "graph" }],
    ["/overview?knowledge=other", "/overview", {}],
  ];
  for (const [from, to, search] of cases) expect(moved(from)).toMatchObject({ options: { to, search, replace: true } });
});

test("current addresses stay where they are", () => {
  for (const address of ["/overview", "/memory", "/memory?view=graph", "/usage?groupBy=memory", "/reviews"])
    expect(moved(address)).toBeUndefined();
});
