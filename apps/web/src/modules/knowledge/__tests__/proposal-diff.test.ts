/// <reference types="bun" />
import { expect, test } from "bun:test";
import { proposalDiff, wordChanges } from "../proposal-diff";

test("a replacement keeps shared lines once and highlights only the changed words", () => {
  const blocks = proposalDiff("A\r\nSend two reminders\r\nB", "A\nSend one reminder\nB");
  expect(blocks.map(({ kind, lines }) => [kind, lines])).toEqual([
    ["same", ["A"]],
    ["removed", ["Send two reminders"]],
    ["added", ["Send one reminder"]],
    ["same", ["B"]],
  ]);
  const changes = wordChanges("Enviar 1 aviso às 9h", "Enviar 2 avisos às 9h", false);
  expect(changes.map(({ text }) => text).join("")).toBe("Enviar 1 aviso às 9h");
  expect(changes.filter(({ changed }) => changed).map(({ text }) => text)).toEqual(["1", "aviso"]);
});

test("new content is added without an artificial old line and unchanged content stays neutral", () => {
  expect(proposalDiff(null, "A\nB")).toEqual([{ kind: "added", start: 0, lines: ["A", "B"], paired: [] }]);
  expect(proposalDiff("A", null)).toEqual([{ kind: "removed", start: 0, lines: ["A"], paired: [] }]);
  expect(proposalDiff("A", "A")).toEqual([{ kind: "same", start: 0, lines: ["A"] }]);
});

test("long edits preserve both revisions without quadratic storage", () => {
  const middle = Array.from({ length: 3000 }, (_, i) => `Item ${i}`).join("\n");
  const before = `Before\n${middle}\nOld`;
  const after = `After\n${middle}\nNew`;
  const blocks = proposalDiff(before, after);
  expect(
    blocks
      .filter((block) => block.kind !== "added")
      .flatMap((block) => block.lines)
      .join("\n"),
  ).toBe(before);
  expect(
    blocks
      .filter((block) => block.kind !== "removed")
      .flatMap((block) => block.lines)
      .join("\n"),
  ).toBe(after);
  expect(blocks.find((block) => block.kind === "same")?.lines).toHaveLength(3000);
});
