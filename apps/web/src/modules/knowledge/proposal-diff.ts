export interface DiffBlock {
  kind: "same" | "removed" | "added";
  start: number;
  lines: string[];
  paired?: string[];
}

type Match = [number, number];

function matches(left: string[], right: string[]): Match[] {
  const pairs: Match[] = [];
  let i = 0;
  let j = 0;
  let end = left.length;
  let stop = right.length;
  while (i < end && j < stop && left[i] === right[j]) pairs.push([i++, j++]);
  while (end > i && stop > j && left[end - 1] === right[stop - 1]) {
    end--;
    stop--;
  }
  if (i < end && j < stop) {
    const stride = stop - j + 1;
    const cells = (end - i + 1) * stride;
    if (cells <= 160_000) {
      const sizes = new Uint32Array(cells);
      const offset = (x: number, y: number) => (end - x) * stride + stop - y;
      for (let x = end - 1; x >= i; x--) {
        for (let y = stop - 1; y >= j; y--) {
          const k = offset(x, y);
          sizes[k] =
            left[x] === right[y]
              ? 1 + (sizes[k - stride - 1] ?? 0)
              : Math.max(sizes[k - stride] ?? 0, sizes[k - 1] ?? 0);
        }
      }
      while (i < end && j < stop) {
        if (left[i] === right[j]) pairs.push([i++, j++]);
        else if ((sizes[offset(i + 1, j)] ?? 0) >= (sizes[offset(i, j + 1)] ?? 0)) i++;
        else j++;
      }
    } else {
      const positions = new Map<string, number[]>();
      for (let y = stop - 1; y >= j; y--) {
        const line = right[y] ?? "";
        const indices = positions.get(line) ?? [];
        indices.push(y);
        positions.set(line, indices);
      }
      for (; i < end && j < stop; i++) {
        const indices = positions.get(left[i] ?? "");
        while (indices?.length && (indices.at(-1) ?? -1) < j) indices.pop();
        const match = indices?.pop();
        if (match !== undefined) {
          pairs.push([i, match]);
          j = match + 1;
        }
      }
    }
  }
  while (end < left.length) pairs.push([end++, stop++]);
  return pairs;
}

const linesOf = (text: string | null) => (text === null ? [] : text.split(/\r\n?|\n/));

export function proposalDiff(before: string | null, after: string | null): DiffBlock[] {
  const left = linesOf(before);
  const right = linesOf(after);
  const blocks: DiffBlock[] = [];
  let i = 0;
  let j = 0;
  const pairs = matches(left, right);
  pairs.push([left.length, right.length]);
  for (const [x, y] of pairs) {
    if (x !== i || y !== j) {
      const removed = left.slice(i, x);
      const added = right.slice(j, y);
      if (removed.length) blocks.push({ kind: "removed", start: i, lines: removed, paired: added });
      if (added.length) blocks.push({ kind: "added", start: j, lines: added, paired: removed });
    }
    if (x < left.length) {
      const last = blocks.at(-1);
      if (last?.kind === "same") last.lines.push(left[x] ?? "");
      else blocks.push({ kind: "same", start: x, lines: [left[x] ?? ""] });
    }
    i = x + 1;
    j = y + 1;
  }
  return blocks;
}

const words = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
const tokens = (line: string) =>
  words
    ? Array.from(words.segment(line), (part) => part.segment)
    : (line.match(/[\p{L}\p{M}\p{N}_]+|\s+|[^\s]/gu) ?? []);

export function wordChanges(line: string, other: string, removed: boolean) {
  const parts = tokens(line);
  const peer = tokens(other);
  const common = removed ? matches(parts, peer).map(([x]) => x) : matches(peer, parts).map(([, y]) => y);
  const unchanged = new Set(common);
  const pieces: { text: string; changed: boolean; offset: number }[] = [];
  for (const [index, text] of parts.entries()) {
    const changed = !unchanged.has(index) && text.trim() !== "";
    const last = pieces.at(-1);
    if (last?.changed === changed) last.text += text;
    else pieces.push({ text, changed, offset: index });
  }
  return pieces;
}
