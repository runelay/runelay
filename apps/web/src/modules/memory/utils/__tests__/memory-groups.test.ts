/// <reference types="bun" />
import { expect, test } from "bun:test";
import { groupMemories } from "../memory-groups";

const at = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).toISOString();
const memory = (slug: string, updatedAt: string, pinned = false) => ({ slug, updatedAt, pinned });
const shape = (groups: ReturnType<typeof groupMemories<ReturnType<typeof memory>>>) =>
  groups.map(({ id, items }) => [id, items.map(({ slug }) => slug)]);

test("groups follow the order of the server, with pinned memories first", () => {
  const thursday = new Date(2026, 11, 31, 15).getTime();
  const memories = [
    memory("old-pinned", at(3, 2), true),
    memory("morning", at(12, 31, 0)),
    memory("monday", at(12, 28, 0)),
    memory("sunday", at(12, 27, 23)),
    memory("first", at(12, 1, 0)),
    memory("november", at(11, 30, 23)),
  ];
  const groups = groupMemories(memories, thursday);
  expect(shape(groups)).toEqual([
    ["pinned", ["old-pinned"]],
    ["today", ["morning"]],
    ["week", ["monday"]],
    ["month", ["sunday", "first"]],
    ["earlier", ["november"]],
  ]);
  expect(groups.flatMap(({ items }) => items)).toEqual(memories);
});

test("a week that starts in the previous month stays before the older ones", () => {
  const friday = new Date(2027, 0, 1, 9).getTime();
  const memories = [memory("yesterday", at(12, 31)), memory("last-week", at(12, 26))];
  expect(shape(groupMemories(memories, friday))).toEqual([
    ["week", ["yesterday"]],
    ["earlier", ["last-week"]],
  ]);
});

test("a memory pinned on the screen joins the pinned ones without a second group", () => {
  const now = new Date(2026, 11, 31, 15).getTime();
  const memories = [memory("a", at(12, 1), true), memory("b", at(12, 31)), memory("c", at(12, 31), true)];
  expect(shape(groupMemories(memories, now))).toEqual([
    ["pinned", ["a", "c"]],
    ["today", ["b"]],
  ]);
});
