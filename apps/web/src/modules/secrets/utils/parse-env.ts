import { SECRET_FIELD_NAME_PATTERN } from "./secret-fields";

export interface ParsedEnv {
  fields: { name: string; value: string }[];
  skipped: string[];
}

const LINE =
  /^[ \t]*(?:export[ \t]+)?([^\s=#][^\s=]*)[ \t]*=[ \t]*(?:"((?:\\[\s\S]|[^"\\])*)"(?=[ \t]*(?:#.*)?\r?$)|'([^']*)'(?=[ \t]*(?:#.*)?\r?$)|`([^`]*)`(?=[ \t]*(?:#.*)?\r?$)|([^\r\n]*))/gm;

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\", $: "$" };

const unescapeValue = (value: string) =>
  value.replace(/\\([\s\S])/g, (match, character: string) => ESCAPES[character] ?? match);

const plainValue = (value: string) => (value.startsWith("#") ? "" : value.replace(/[ \t]+#.*$/, "").trim());

export const parseEnv = (text: string): ParsedEnv => {
  const values = new Map<string, string>();
  const skipped = new Set<string>();
  for (const [, name = "", double, single, backtick, plain = ""] of text.replace(/^\uFEFF/, "").matchAll(LINE)) {
    if (!SECRET_FIELD_NAME_PATTERN.test(name)) {
      skipped.add(name);
      continue;
    }
    values.set(name, double === undefined ? (single ?? backtick ?? plainValue(plain)) : unescapeValue(double));
  }
  return { fields: Array.from(values, ([name, value]) => ({ name, value })), skipped: [...skipped] };
};
