const EMOJI = /^\p{Extended_Pictographic}/u;

const EMOJI_OR_HIDDEN =
  /(\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|\uFE0F)?)*|(?! )[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Z}\p{Default_Ignorable_Code_Point}\u2800])/u;

export interface TextPart {
  at: number;
  text: string;
  hidden: boolean;
}

export const codePoint = (character: string) =>
  `U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;

export const splitHidden = (value: string, keep = ""): TextPart[] => {
  let at = 0;
  return value
    .split(EMOJI_OR_HIDDEN)
    .map((text, index) => {
      const hidden = index % 2 === 1 && text !== keep && !EMOJI.test(text);
      const part = { at, text: hidden ? codePoint(text) : text, hidden };
      at += text.length;
      return part;
    })
    .filter(({ text }) => text);
};

export const revealHidden = (value: string) =>
  splitHidden(value)
    .map(({ text, hidden }) => (hidden ? `[${text}]` : text))
    .join("");
