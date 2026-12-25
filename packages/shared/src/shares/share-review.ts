export type CredentialKind = "privateKey" | "token" | "password" | "urlPassword";

export interface FoundCredential {
  kind: CredentialKind;
  line: number;
}

export interface FoundHiddenCharacter {
  code: string;
  line: number;
}

const CREDENTIALS: [CredentialKind, RegExp][] = [
  ["privateKey", /-----BEGIN [A-Z ]{0,40}PRIVATE KEY/],
  ["urlPassword", /[a-z][a-z0-9+.-]{0,30}:\/\/[^\s/:@]{0,200}:[^\s/@]{1,200}@/i],
  [
    "token",
    /\b(?:sk-[\w-]{16,}|(?:sk|rk|pk)_(?:live|test)_\w{10,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|glpat-[\w-]{16,}|xox[a-z]-[\w-]{10,}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{30,}|rl_\w{20,}|npm_\w{30,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]+)/,
  ],
  ["token", /\b(?:bearer|basic)\s+[\w.~+/-]{20,}/i],
  [
    "password",
    /(?:password|passwd|senha|secret|api[_-]?key|access[_-]?key|token|密码)["'`]?\s{0,5}[:=：]\s{0,5}["'`]?[^\s"'`<{$[]{6,}/i,
  ],
];

const HIDDEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u{115F}\u{1160}\u{3164}\u{FFA0}]|[\u{FE00}-\u{FE0E}]|[\u{E0100}-\u{E01EF}]/gu;

const PLAIN_CONTROLS = new Set(["\t", "\n", "\r"]);

const JOINERS = new Set(["\u200C", "\u200D"]);

const BEFORE_JOINER = /(?:(?!\p{Script=Latin})\p{L}|\p{M}|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u{FE0F})$/u;

const AFTER_JOINER = /^(?:(?!\p{Script=Latin})\p{L}|\p{Extended_Pictographic})/u;

const linesOf = (text: string) => text.split(/\r\n|\r|\n/);

const joinsLetters = (line: string, index: number) =>
  BEFORE_JOINER.test(line.slice(Math.max(0, index - 2), index)) && AFTER_JOINER.test(line.slice(index + 1, index + 3));

export const findCredentials = (text: string): FoundCredential[] =>
  linesOf(text).flatMap((line, index) => {
    const found = CREDENTIALS.find(([, pattern]) => pattern.test(line));
    return found ? [{ kind: found[0], line: index + 1 }] : [];
  });

export const findHiddenCharacters = (text: string): FoundHiddenCharacter[] =>
  linesOf(text).flatMap((line, row) =>
    [...line.matchAll(HIDDEN)]
      .filter(({ 0: letter, index }) => {
        if (PLAIN_CONTROLS.has(letter)) return false;
        return !JOINERS.has(letter) || !joinsLetters(line, index);
      })
      .map(([letter]) => ({
        code: `U+${(letter.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`,
        line: row + 1,
      })),
  );
