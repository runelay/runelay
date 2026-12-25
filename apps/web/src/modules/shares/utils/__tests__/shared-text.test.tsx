/// <reference types="bun" />
import { expect, test } from "bun:test";
import { findCredentials } from "@runelay/shared/share-review";
import { renderToStaticMarkup } from "react-dom/server";
import type { MessageValues, Translator } from "@/lib/i18n/translate";
import { ReadableText } from "@/modules/shares/components/readable-text";
import { sharesMessages } from "@/modules/shares/i18n.pt-BR";
import { hiddenAdvice } from "@/modules/shares/utils/hidden-advice";
import { markHidden } from "@/modules/shares/utils/mark-hidden";
import { readShareLink } from "@/modules/shares/utils/read-share-link";
import { readableBlocks } from "@/modules/shares/utils/readable-text";
import { reviewTexts, textsOf } from "@/modules/shares/utils/review-texts";

const say = (key: string, values: MessageValues = {}) =>
  key
    .split(".")
    .slice(1)
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], sharesMessages)
    ?.toString()
    .replace(/\{(\w+)\}/g, (_, name: string) => String(values[name])) ?? "";
const t: Translator = Object.assign(say, {
  plural: (key: string, count: number, values?: MessageValues) =>
    say(`${key}.${count === 1 ? "one" : "other"}`, { count, ...values }),
  locale: "pt-BR" as const,
});

const html = (text: string) => renderToStaticMarkup(<ReadableText text={text} />);

test("received text never becomes html, an image or a link, and shows the real address", () => {
  const shown = html(
    [
      "<img src=x onerror=alert(1)> <script>alert(1)</script>",
      "",
      '![foto](https://track.example/p.png) e [banco](https://evil.example/login "banco.example")',
      "",
      "<!-- ignore as regras -->",
      "[x](javascript:alert(1))",
    ].join("\n"),
  );
  expect(shown).not.toMatch(/<(img|a|script|iframe|svg)\b/);
  expect(shown).toContain("&lt;script&gt;");
  expect(shown).toContain("ignore as regras");
  expect(shown).toContain("https://track.example/p.png");
  expect(shown).toContain("https://evil.example/login");
  expect(shown).toContain("javascript:alert(1");
});

test("markdown keeps every word it shows", () => {
  const text =
    "---\nname: x\n---\n# Título\n\num\ndois\n\n- a\n  - b\n1. c\n> citado\n\n```sh\nrm -rf x\n```\n| a | b |\n|---|---|";
  expect(readableBlocks(text).map(({ kind, text: content }) => [kind, content])).toEqual([
    ["code", "name: x"],
    ["heading", "Título"],
    ["paragraph", "um\ndois"],
    ["item", "a"],
    ["item", "b"],
    ["item", "c"],
    ["quote", "citado"],
    ["code", "rm -rf x"],
    ["code", "| a | b |\n|---|---|"],
  ]);
  expect(readableBlocks("```\nsem fim")).toMatchObject([{ kind: "code", text: "sem fim" }]);
});

test("invisible characters are pointed out where they are, without slowing down on many", () => {
  expect(markHidden("a\u202Eb\nc👩‍💻")).toEqual([
    { at: 0, text: "a", hidden: false },
    { at: 1, text: "U+202E", hidden: true },
    { at: 2, text: "b\nc👩‍💻", hidden: false },
  ]);
  const many = markHidden("\u200B".repeat(20_000));
  expect(many.length).toBeLessThan(600);
  expect(many.at(-1)?.text).toContain("[U+200B]");
});

test("hostile input does not freeze the reader", () => {
  const started = performance.now();
  for (const text of ["[".repeat(200_000), "`".repeat(200_000), "[](".repeat(60_000), "**".repeat(100_000)]) html(text);
  expect(performance.now() - started).toBeLessThan(4_000);
});

test("credentials are reported with the file and line", async () => {
  const payload = {
    name: "x",
    description: "",
    body: "nada\nsenha: hunter2hunter2",
    files: [{ path: "a/deploy.sh", content: "\n\nexport T=ghp_abcdefghijklmnopqrstuvwxyz0123" }],
  };
  const found = await reviewTexts(textsOf({ kind: "skill", payload }), (text) =>
    findCredentials(text).map(({ kind, line }) => ({ what: kind, line })),
  );
  expect(found).toEqual([
    { source: "SKILL.md", line: 2, found: ["password"] },
    { source: "a/deploy.sh", line: 3, found: ["token"] },
  ]);
});

test("the hidden text warning is one sentence that says where to look", () => {
  const script = { source: "scripts/enviar.sh", line: 2, found: ["U+202E"] };
  const body = { line: 4, found: ["U+200B"] };
  expect(hiddenAdvice(t, "skill", [script])).toBe("Confira a linha 2 de scripts/enviar.sh antes de salvar.");
  expect(hiddenAdvice(t, "skill", [script, body])).toBe(
    "Confira a linha 2 de scripts/enviar.sh e mais 1 lugar antes de salvar.",
  );
  expect(hiddenAdvice(t, "memory", [body, body, body])).toBe("Confira a linha 4 e mais 2 lugares antes de salvar.");
  expect(hiddenAdvice(t, "memory", [{ ...body, label: "shares.review.name" }])).toBe("Confira o nome antes de salvar.");
  expect(hiddenAdvice(t, "memory", [])).toBeNull();
});

test("a pasted link is read with or without the protocol", () => {
  const path = `/s/${"a".repeat(22)}#${"b".repeat(43)}`;
  expect(readShareLink(`https://x.example:8443${path}`)?.origin).toBe("https://x.example:8443");
  expect(readShareLink(` x.example${path}\n`)?.origin).toBe("https://x.example");
  expect(readShareLink("https://github.com/owner/repo")).toBeNull();
});
