import type { MessageKey } from "@/lib/i18n";
import type { SharedItem } from "./shared-item";

const BUSY_MS = 12;
const SKILL_BODY = "SKILL.md";

export interface ReviewedText {
  label?: MessageKey;
  source?: string;
  text: string;
}

export interface ReviewFinding {
  label?: MessageKey;
  source?: string;
  line: number;
  found: string[];
}

const NAME = "shares.review.name";
const DESCRIPTION = "shares.review.description";
const PATH = "shares.review.path";

export const textsOf = ({ kind, payload }: SharedItem): ReviewedText[] => {
  const name = { label: NAME, text: payload.name } as const;
  if (kind === "memory") return [name, { label: DESCRIPTION, text: payload.description }, { text: payload.body }];
  if (kind === "skill")
    return [
      name,
      { label: DESCRIPTION, text: payload.description },
      { source: SKILL_BODY, text: payload.body },
      ...payload.files.flatMap(({ path, content }) => [
        { label: PATH, source: path, text: path } as const,
        { source: path, text: content },
      ]),
    ];
  if ("value" in payload) return [name, { text: payload.value }];
  return [name, ...payload.fields.map((field) => ({ source: field.name, text: `${field.name}\n${field.value}` }))];
};

export const reviewTexts = async (
  texts: ReviewedText[],
  find: (text: string) => { what: string; line: number }[],
): Promise<ReviewFinding[]> => {
  const findings: ReviewFinding[] = [];
  let since = performance.now();
  for (const { text, ...place } of texts) {
    const lines = new Map<number, Set<string>>();
    for (const { what, line } of find(text)) lines.set(line, (lines.get(line) ?? new Set()).add(what));
    for (const [line, found] of lines) findings.push({ ...place, line, found: [...found] });
    if (performance.now() - since < BUSY_MS) continue;
    await new Promise((resolve) => setTimeout(resolve));
    since = performance.now();
  }
  return findings;
};
