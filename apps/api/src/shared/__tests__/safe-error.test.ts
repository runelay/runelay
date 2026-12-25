import { expect, test } from "bun:test";
import { REDACTED, redactValues } from "@/shared/utils/redact-values";
import { describeError, safeReason } from "@/shared/utils/safe-error";

const SECRET = "s3cret/value 1";

test("an error is described by name, code and place, never by what it carries", () => {
  const cause = Object.assign(new Error(SECRET), { body: SECRET });
  const error = Object.assign(new Error(`failed\n    at ${SECRET}:1:1`, { cause }), { code: SECRET, params: [SECRET] });
  const text = describeError(error);
  expect(text).toContain("safe-error.test.ts");
  expect(text).toContain("Causa: Error: detalhe omitido");
  expect(text).not.toContain("s3cret");
  expect(describeError(Object.assign(new Error("x"), { name: SECRET, code: "SQLITE_BUSY" }))).toStartWith(
    "Error SQLITE_BUSY: detalhe omitido",
  );
  for (const thrown of [SECRET, { SECRET }, [SECRET], null]) expect(describeError(thrown)).not.toContain("s3cret");
});

test("only known storage reasons are printed", () => {
  for (const reason of ["database is locked", "UNIQUE constraint failed: member.id", "no such table: session"])
    expect(safeReason(reason)).toBe(reason);
  for (const reason of [SECRET, `no such table: a ${SECRET}`, `database is locked ${SECRET}`, 'near "x": syntax error'])
    expect(safeReason(reason)).toBe("detalhe omitido");
});

test("values are hidden in every form, in texts and in keys", () => {
  const quoted = 'with "quotes"';
  const input = { [SECRET]: [`?k=${encodeURIComponent(SECRET)}`, JSON.stringify({ quoted })], other: 1, none: null };
  expect<unknown>(redactValues(input, [SECRET, quoted, "abc"])).toEqual({
    [REDACTED]: [`?k=${REDACTED}`, `{"quoted":"${REDACTED}"}`],
    other: 1,
    none: null,
  });
  expect(redactValues("abc", ["abc", ""])).toBe("abc");
});
