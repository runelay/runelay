/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { toolListState } from "@/modules/sources/utils/tool-list-state";

describe("toolListState", () => {
  test("tells a failed connection, a connection without tools and an empty filter apart", () => {
    expect(toolListState({ failed: true, count: 0, filter: {} })).toBe("failed");
    expect(toolListState({ failed: true, count: 0, filter: { query: "ship" } })).toBe("failed");
    expect(toolListState({ failed: false, count: 0, filter: {} })).toBe("none");
    expect(toolListState({ failed: false, count: 0, filter: { query: "" } })).toBe("none");
    expect(toolListState({ failed: false, count: 0, filter: { query: "ship" } })).toBe("filtered");
    expect(toolListState({ failed: false, count: 0, filter: { access: "write" } })).toBe("filtered");
    expect(toolListState({ failed: false, count: 3, filter: { query: "ship" } })).toBe("listed");
  });
});
