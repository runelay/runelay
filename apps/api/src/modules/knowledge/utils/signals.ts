import { createHash } from "node:crypto";
import { foldText } from "@/shared/utils/fold-text";

const DAYS = new Map(
  [
    ["segunda", "monday"],
    ["terca", "tuesday"],
    ["quarta", "wednesday"],
    ["quinta", "thursday"],
    ["sexta", "friday"],
    ["sabado", "saturday"],
    ["domingo", "sunday"],
  ].flatMap((names, index) => names.map((name) => [name, index + 1] as const)),
);

const setOf = (words: string) => new Set(words.split(" "));

const RELEASE = setOf(
  "lancamento lancado lancada lancar lanca publicar publicado publicada publicacao publica launch launches launched release releases released deploy deploys deployed publish publishes published",
);
const FILLER = setOf(
  "feira todos todas toda todo com por para sempre deve devemos nunca nao pode podemos fazer agora sera passou mudou apenas somente permitido proibido the and for every always from only now must will can cannot should never not allowed forbidden",
);
const FORBIDS = setOf("nao nunca proibido never not cannot forbidden");
const REQUIRES = setOf("sempre deve devemos pode permitido always must allowed should");
const ORDINALS = setOf("segunda terca quarta quinta sexta");
const AFTER_DAY = setOf("depois antes pela apos ate cedo quando");

const wordsOf = (text: string) => text.match(/[\p{L}\p{N}_]+/gu) ?? [];

const subjectOf = (word: string) => {
  if (RELEASE.has(word)) return "release";
  if (word === "aplicativo" || word === "application") return "app";
  return FILLER.has(word) || word.length <= 2 ? null : word;
};

const isOrdinal = (word: string, next: string | undefined) =>
  next !== undefined && ORDINALS.has(word) && !DAYS.has(next) && subjectOf(next) !== null && !AFTER_DAY.has(next);

const hash = (text: string) => createHash("sha256").update(text).digest("hex");

const signalOf = (day: number | null, forbids: boolean, requires: boolean) => {
  if (day !== null) return forbids ? null : { group: "day", signal: day };
  if (forbids) return { group: "policy", signal: -1 };
  return requires ? { group: "policy", signal: 1 } : null;
};

export const signatureOf = (body: string): { topic: string | null; signal: number | null } => {
  const none = { topic: null, signal: null };
  const sentence = wordsOf(foldText(body.slice(0, 512)).split(/[.!?\n]/)[0] ?? "").slice(0, 32);
  const subjects: string[] = [];
  let day: number | null = null;
  for (const [index, word] of sentence.entries()) {
    const weekday = DAYS.get(word);
    if (weekday && !isOrdinal(word, sentence[index + 1])) {
      if (day !== null && day !== weekday) return none;
      day = weekday;
      continue;
    }
    const subject = subjectOf(word);
    if (subject) subjects.push(subject);
  }
  const unique = [...new Set(subjects)].sort();
  if (unique.length < 2) return none;
  const found = signalOf(
    day,
    sentence.some((word) => FORBIDS.has(word)),
    sentence.some((word) => REQUIRES.has(word)),
  );
  if (!found) return none;
  const terms = found.group === "day" ? unique : subjects;
  return { topic: hash(`${found.group}/${terms.join(" ")}`), signal: found.signal };
};

export const bodyStampOf = (slug: string, body: string) => {
  const text = body.trim();
  return hash(text.length < 20 && wordsOf(text).length < 3 ? `${slug}\n${text}` : text);
};
