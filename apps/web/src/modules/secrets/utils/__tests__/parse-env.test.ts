/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { parseEnv } from "../parse-env";

const parsed = (text: string) =>
  Object.fromEntries(parseEnv(text).fields.map(({ name, value }) => [name, value] as const));

describe("parseEnv", () => {
  test("reads plain lines, export, comments and blank lines", () => {
    expect(parsed("# note\n\nexport HOST=db.example\r\nPORT = 5432 # default\nEMPTY=\n#OFF=1")).toEqual({
      HOST: "db.example",
      PORT: "5432",
      EMPTY: "",
    });
  });

  test("keeps equal signs and hashes that belong to the value", () => {
    expect(parsed('URL=postgres://u:p@h/db?a=1&b=2\nTOKEN=abc#def==\nQUOTED="a # b" # comment')).toEqual({
      URL: "postgres://u:p@h/db?a=1&b=2",
      TOKEN: "abc#def==",
      QUOTED: "a # b",
    });
  });

  test("handles quotes, escapes and values on several lines", () => {
    expect(
      parsed('A=\'it is $raw\\n\'\nB="one\\ntwo \\"x\\""\nPEM="-----BEGIN-----\nabc\n-----END-----"\nC=`c`'),
    ).toEqual({
      A: "it is $raw\\n",
      B: 'one\ntwo "x"',
      PEM: "-----BEGIN-----\nabc\n-----END-----",
      C: "c",
    });
  });

  test("keeps the raw text when a quote does not close the value", () => {
    expect(parsed("A='it's fine\nB=\"open\nC=3")).toEqual({ A: "'it's fine", B: '"open', C: "3" });
  });

  test("the last duplicate wins and odd names stay out", () => {
    const { fields, malformed } = parseEnv("A=1\nA=2\n9BAD=x\n__proto__=safe\n");
    expect(fields).toEqual([
      { name: "A", value: "2" },
      { name: "__proto__", value: "safe" },
    ]);
    expect(malformed).toEqual([3]);
  });

  test("points to the lines it could not read by number", () => {
    expect(parseEnv("hello\nworld")).toEqual({ fields: [], malformed: [1, 2] });
    expect(parseEnv("\uFEFF# note\r\nA=1\r\n\r\nTOKEN abc\r\n=lost\r\nB=2").malformed).toEqual([4, 5]);
    expect(parseEnv("postgres://u:p@h/db?a=1").malformed).toEqual([1]);
  });

  test("counts the lines of a value that spans several of them", () => {
    const pem = 'PEM="-----BEGIN-----\nabc\n-----END-----" # key';
    expect(parseEnv(pem).malformed).toEqual([]);
    expect(parseEnv(`${pem}\nbroken\n9BAD="x\ny"\nC=3`).malformed).toEqual([4, 5]);
  });
});
