import { expect, test } from "bun:test";
import { hasDotSegment } from "@/modules/connectors/utils/dot-segments";

test("finds every spelling of a dot segment a URL parser or server resolves", () => {
  for (const value of [".", "..", "%2e", "%2E%2e", ".%2e", "%252e%252e", "a%2F..%2Fb", "a%5C..", "%25252e."])
    expect(hasDotSegment(`/items/${value}`)).toBe(true);
  expect(hasDotSegment("/items/../x")).toBe(true);
  for (const value of ["...", "a.b", "..a", "file.", "100%25", "%2e%2e%2e", ""])
    expect(hasDotSegment(`/items/${value}`)).toBe(false);
});
