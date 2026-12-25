export interface TextBlock {
  at: number;
  kind: "heading" | "item" | "quote" | "code" | "rule" | "paragraph";
  text: string;
  mark?: string;
  depth?: number;
}

export interface TextRun {
  at: number;
  kind: "plain" | "code" | "strong" | "link";
  text: string;
  address?: string;
}

const FENCE = /^\s{0,3}(`{3,}|~{3,})(.*)$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const RULE = /^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const ITEM = /^(\s*)([-*+]|\d{1,4}[.)])\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const TABLE = /^\s*\|/;
const DEPTH_MAX = 4;

const RUNS = /(`[^`\n]{1,1000}`|\*\*[^*\n]{1,1000}\*\*|!?\[[^\]\n]{0,500}\]\([^)\n]{1,2000}\))/;
const LINK = /^!?\[([^\]]*)\]\((.*)\)$/;

export const readableBlocks = (text: string): TextBlock[] => {
  const lines = text.split(/\r\n|\r|\n/);
  const blocks: TextBlock[] = [];
  let open = false;
  let index = 0;

  const add = (block: Omit<TextBlock, "at">) => {
    blocks.push({ at: index, ...block });
    open = block.kind === "paragraph" || block.kind === "item" || block.kind === "quote";
  };

  const take = (ends: (line: string) => boolean) => {
    const start = index + 1;
    let end = start;
    while (end < lines.length && !ends(lines[end] ?? "")) end += 1;
    return { end, text: lines.slice(start, end).join("\n") };
  };

  if (lines[0]?.trim() === "---") {
    const { end, text: header } = take((line) => line.trim() === "---");
    if (end < lines.length) {
      add({ kind: "code", text: header });
      index = end + 1;
    }
  }

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const last = blocks.at(-1);
    const fence = FENCE.exec(line);
    const heading = HEADING.exec(line);
    const item = ITEM.exec(line);
    const quote = QUOTE.exec(line);
    if (fence) {
      const [, mark = "", info = ""] = fence;
      const { end, text: code } = take((next) => next.trim().startsWith(mark) && /^[`~]+$/.test(next.trim()));
      add({ kind: "code", text: code, mark: info.trim() });
      index = end;
    } else if (!line.trim()) open = false;
    else if (heading) add({ kind: "heading", text: heading[2] ?? "", depth: heading[1]?.length });
    else if (RULE.test(line)) add({ kind: "rule", text: "" });
    else if (item)
      add({
        kind: "item",
        text: item[3] ?? "",
        mark: item[2],
        depth: Math.min(DEPTH_MAX, Math.floor((item[1] ?? "").replaceAll("\t", "  ").length / 2)),
      });
    else if (quote && open && last?.kind === "quote") last.text += `\n${quote[1]}`;
    else if (quote) add({ kind: "quote", text: quote[1] ?? "" });
    else if (TABLE.test(line)) {
      const { end, text: rest } = take((next) => !TABLE.test(next));
      add({ kind: "code", text: rest ? `${line}\n${rest}` : line });
      index = end - 1;
    } else if (open && last) last.text += `\n${line.trim()}`;
    else add({ kind: "paragraph", text: line.trim() });
    index += 1;
  }
  return blocks;
};

const runOf = (text: string): Omit<TextRun, "at"> => {
  const link = LINK.exec(text);
  if (link) return { kind: "link", text: link[1] ?? "", address: link[2] };
  return text.startsWith("`") ? { kind: "code", text: text.slice(1, -1) } : { kind: "strong", text: text.slice(2, -2) };
};

export const textRuns = (text: string): TextRun[] => {
  let at = 0;
  return text
    .split(RUNS)
    .map((part, index) => {
      const run: TextRun = { at, ...(index % 2 ? runOf(part) : { kind: "plain" as const, text: part }) };
      at += part.length;
      return run;
    })
    .filter((run) => run.text || run.address);
};
