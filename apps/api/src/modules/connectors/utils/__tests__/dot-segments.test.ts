import { expect, test } from "bun:test";
import { hasBlankSegment, hasDotSegment, isBlankValue } from "@/modules/connectors/utils/dot-segments";

test("finds every spelling of a dot segment a URL parser or server resolves", () => {
  for (const value of [".", "..", "%2e", "%2E%2e", ".%2e", "%252e%252e", "a%2F..%2Fb", "a%5C..", "%25252e."])
    expect(hasDotSegment(`/items/${value}`)).toBe(true);
  expect(hasDotSegment("/items/../x")).toBe(true);
  for (const value of ["...", "a.b", "..a", "file.", "100%25", "%2e%2e%2e", ""])
    expect(hasDotSegment(`/items/${value}`)).toBe(false);
});

test("finds every spelling of a blank value and keeps a malformed escape as text", () => {
  for (const value of [undefined, null, "", "  ", "%20", "%2520", "%09"]) expect(isBlankValue(value)).toBe(true);
  for (const value of [0, false, "a", "%20a", "%", "%zz", "%E0%A4%A"]) expect(isBlankValue(value)).toBe(false);
});

test("finds a blank segment of a URL next to a malformed escape", () => {
  for (const path of ["items//x", "items/%20", "items/%zz/", "items/:send"])
    expect(hasBlankSegment(`https://api.example.com/${path}`)).toBe(true);
  for (const path of ["items/x", "items/%zz", "items/100%", "items/x:send"])
    expect(hasBlankSegment(`https://api.example.com/${path}`)).toBe(false);
});
