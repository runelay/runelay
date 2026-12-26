/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { ApiKeyView } from "@runelay/shared";
import { setupScope } from "@/modules/setup/stores/setup-marks.store";
import { keyUsage, usedKeyNames } from "@/modules/setup/utils/key-usage";
import { singleFlight } from "@/modules/setup/utils/single-flight";

const keyOf = (id: string, name: string | null, lastRequest: string | null): ApiKeyView => ({
  id,
  name,
  start: `rl_${id}`,
  createdAt: "2026-12-01T00:00:00.000Z",
  lastRequest,
  expiresAt: null,
  ownerId: "u1",
});

describe("keyUsage", () => {
  const keys = [
    keyOf("a", "Claude Code", null),
    keyOf("b", "Codex · Logistics", "2026-12-20T10:00:00.000Z"),
    keyOf("c", null, "2026-12-21T10:00:00.000Z"),
    keyOf("d", "Cursor", null),
  ];

  test("shows each key by its own name with the most recently used first", () => {
    expect(keyUsage(keys).map(({ name }) => name)).toEqual(["rl_c", "Codex · Logistics", "Claude Code", "Cursor"]);
    expect(keyUsage(undefined)).toEqual([]);
  });

  test("counts a key as used only after a request, whatever its name says", () => {
    expect(usedKeyNames(keys)).toEqual(["rl_c", "Codex · Logistics"]);
    expect(usedKeyNames([keyOf("a", "Claude Code", null), keyOf("d", "Cursor", null)])).toEqual([]);
  });
});

describe("singleFlight", () => {
  test("runs once for the same id, also after it succeeded, and keeps ids apart", async () => {
    const started: string[] = [];
    const issue = singleFlight(async (name: string) => {
      started.push(name);
      await Bun.sleep(1);
      return `key-${started.length}`;
    });
    const [first, second] = await Promise.all([issue("claude", "Claude Code"), issue("claude", "Claude Code")]);
    expect([first, second]).toEqual(["key-1", "key-1"]);
    expect(await issue("claude", "Claude Code")).toBe("key-1");
    expect(await issue("codex", "Codex")).toBe("key-2");
    expect(started).toEqual(["Claude Code", "Codex"]);
  });

  test("tries again after a failure", async () => {
    let calls = 0;
    const issue = singleFlight(async (_name: string) => {
      calls += 1;
      if (calls === 1) throw new Error("offline");
      return "key";
    });
    await expect(issue("claude", "Claude Code")).rejects.toThrow("offline");
    await Bun.sleep(1);
    expect(await issue("claude", "Claude Code")).toBe("key");
    expect(calls).toBe(2);
  });
});

test("setup marks are kept per person inside each organization", () => {
  expect(setupScope("o1", "u1")).not.toBe(setupScope("o1", "u2"));
  expect(setupScope("o1", "u1")).not.toBe(setupScope("o2", "u1"));
});
