import { describe, expect, test } from "bun:test";
import { revealHidden, splitHidden } from "../visible-text";

describe("visible text", () => {
  test("shows bidi, zero-width, control and tag characters as code points", () => {
    expect(revealHidden("safe\u202Egnp.exe")).toBe("safe[U+202E]gnp.exe");
    expect(revealHidden("a\u200Bb\u2066c\u2069")).toBe("a[U+200B]b[U+2066]c[U+2069]");
    expect(revealHidden("a\u0000b\u009Bc\nd")).toBe("a[U+0000]b[U+009B]c[U+000A]d");
    expect(revealHidden("x\u{E0041}")).toBe("x[U+E0041]");
    expect(revealHidden("x\uD800y")).toBe("x[U+D800]y");
  });

  test("shows blanks that look like a space or like nothing", () => {
    expect(revealHidden("a\u00A0b\u3164c\u2800d\u2028e")).toBe("a[U+00A0]b[U+3164]c[U+2800]d[U+2028]e");
  });

  test("keeps ordinary text, accents, scripts and emoji", () => {
    for (const text of ["servidor de deploy", "Conexão", "机密", "xn--pple-43d.com", "❤️ 👨‍👩‍👧 👍🏽", ""])
      expect(revealHidden(text)).toBe(text);
  });

  test("shows a joiner or a variation selector outside an emoji", () => {
    expect(revealHidden("pay\u200Dpal a\uFE0F")).toBe("pay[U+200D]pal a[U+FE0F]");
    expect(revealHidden("❤\uFE0F\uFE0F")).toBe("❤\uFE0F[U+FE0F]");
  });

  test("keeps the line breaks of formatted arguments and marks the rest", () => {
    const parts = splitHidden(JSON.stringify({ to: "a\u202Eb" }, null, 2), "\n");
    expect(parts.filter(({ hidden }) => hidden).map(({ text }) => text)).toEqual(["U+202E"]);
    expect(parts.filter(({ text }) => text === "\n")).toHaveLength(2);
    expect(new Set(parts.map(({ at }) => at)).size).toBe(parts.length);
  });
});
