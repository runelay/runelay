import { SECRET_FIELD_NAME_PATTERN } from "./secret-fields";

export interface ParsedEnv {
  fields: { name: string; value: string }[];
  malformed: number[];
}

const LINE =
  /^[ \t]*(?:export[ \t]+)?([^\s=#][^\s=]*)[ \t]*=[ \t]*(?:"((?:\\[\s\S]|[^"\\])*)"(?=[ \t]*(?:#.*)?\r?$)|'([^']*)'(?=[ \t]*(?:#.*)?\r?$)|`([^`]*)`(?=[ \t]*(?:#.*)?\r?$)|([^\r\n]*))/gm;

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\", $: "$" };

const unescapeValue = (value: string) =>
  value.replace(/\\([\s\S])/g, (match, character: string) => ESCAPES[character] ?? match);

const plainValue = (value: string) => (value.startsWith("#") ? "" : value.replace(/[ \t]+#.*$/, "").trim());

export const parseEnv = (text: string): ParsedEnv => {
  const values = new Map<string, string>();
  const readLine = (
    match: string,
    name: string,
    double?: string,
    single?: string,
    backtick?: string,
    plain = "",
  ): string => {
    const lineBreaks = match.replace(/[^\n]/g, "");
    if (!SECRET_FIELD_NAME_PATTERN.test(name)) return `?${lineBreaks}`;
    values.set(name, double === undefined ? (single ?? backtick ?? plainValue(plain)) : unescapeValue(double));
    return lineBreaks;
  };
  const unread = text.replace(/^\uFEFF/, "").replace(LINE, readLine);
  const malformed = unread
    .split("\n")
    .flatMap((line, index) => (line.trim() === "" || line.trim().startsWith("#") ? [] : [index + 1]));
  return { fields: Array.from(values, ([name, value]) => ({ name, value })), malformed };
};
