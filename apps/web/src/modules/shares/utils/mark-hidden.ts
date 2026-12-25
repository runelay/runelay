import { findHiddenCharacters } from "@runelay/shared/share-review";
import { codePoint, type TextPart } from "@/lib/visible-text";

const MARKS_MAX = 500;

export const markHidden = (text: string): TextPart[] => {
  const codes = findHiddenCharacters(text).map(({ code }) => code);
  if (codes.length === 0) return text ? [{ at: 0, text, hidden: false }] : [];
  const parts: TextPart[] = [];
  let plain = "";
  let from = 0;
  let at = 0;
  let next = 0;
  for (const letter of text) {
    const code = codePoint(letter);
    if (code !== codes[next]) {
      plain += letter;
    } else {
      next += 1;
      if (next > MARKS_MAX) {
        plain += `[${code}]`;
      } else {
        if (plain) parts.push({ at: from, text: plain, hidden: false });
        parts.push({ at, text: code, hidden: true });
        plain = "";
        from = at + letter.length;
      }
    }
    at += letter.length;
  }
  if (plain) parts.push({ at: from, text: plain, hidden: false });
  return parts;
};
