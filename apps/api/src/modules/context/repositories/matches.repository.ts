import { attemptSync, type ContextMatchGroup, contextSearchSchema, ok, type Page, type Result } from "@runelay/shared";
import { z } from "zod";
import { db } from "@/db/connection";
import { activeMemory } from "@/modules/knowledge/utils/access-sql";
import { memoryVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { contextFallbacks, contextQuery } from "@/shared/utils/fts-query";
import { pageOf } from "@/shared/utils/page";
import { visibleTo } from "@/shared/utils/visibility";

const orderSchema = z.enum(["rank", "asc", "desc"]);
export const commandsSchema = contextSearchSchema.pick({ query: true }).extend({ sort: orderSchema.optional() });
export type CommandInput = z.infer<typeof commandsSchema>;

export const matchesSchema = commandsSchema.extend({
  kind: z.enum(["memory", "skill"]),
  sort: orderSchema.default("rank"),
  cursor: z.coerce.number().int().min(0).max(1_000_000).default(0),
  slug: z.string().min(1).max(300).optional(),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

const MARK = "\u001f";
const ORDER = {
  rank: "(m.name = ? COLLATE NOCASE OR m.slug = ? COLLATE NOCASE) DESC, rank",
  asc: "m.name COLLATE NOCASE ASC",
  desc: "m.name COLLATE NOCASE DESC",
};

interface MarkedRow {
  slug: string;
  identifier: string;
  name: string;
  description: string;
  body: string;
}

const excerpt = (value: string) => {
  const line = value.trim();
  let start = Math.max(0, line.indexOf(MARK) - 66);
  if (start && /[\uDC00-\uDFFF]/.test(line.charAt(start))) start--;
  let end = start + 230;
  if (/[\uDC00-\uDFFF]/.test(line.charAt(end))) end--;
  const text = line.slice(start, end);
  const close = text.split(MARK).length % 2 === 0 ? MARK : "";
  return (start ? "…" : "") + text + close + (end < line.length ? "…" : "");
};

const group = (row: MarkedRow, offset: number, limit: number): ContextMatchGroup => {
  const excerpts: ContextMatchGroup["excerpts"] = [];
  let count = 0;
  for (const field of [row.description, row.body]) {
    for (const line of field.split("\n")) {
      if (!line.includes(MARK)) continue;
      if (count >= offset && excerpts.length < limit) excerpts.push({ position: count, text: excerpt(line) });
      count++;
    }
  }
  if (!count && !row.name.includes(MARK) && row.identifier.includes(MARK)) {
    if (!offset) excerpts.push({ position: count, text: excerpt(row.identifier) });
    count = 1;
  }
  const next = offset + excerpts.length;
  return {
    slug: row.slug,
    name: row.name,
    count: count + Number(row.name.includes(MARK)),
    excerpts,
    nextOffset: next < count ? next : null,
  };
};

export const matches = (
  organizationId: string,
  { query, kind, sort, cursor, slug, offset }: z.infer<typeof matchesSchema>,
  viewerId: string | null,
): Result<Page<ContextMatchGroup>> => {
  const match = contextQuery(query);
  if (!match) return ok(pageOf([], 0, 0));
  const table = kind === "memory" ? "memories" : "skills";
  const index = `${table}_fts`;
  const visible =
    kind === "memory" ? `${memoryVisibleTo("m")} AND ${activeMemory("m")}` : `m.enabled=1 AND ${visibleTo("m")}`;
  const from = `FROM ${index} CROSS JOIN ${table} m ON m.organization_id=${index}.organization_id AND m.slug=${index}.slug
    WHERE ${index} MATCH ? AND ${index}.organization_id=? AND ${visible}${slug ? " AND m.slug=?" : ""}`;
  const args = [match, organizationId, viewerId, ...(slug ? [slug] : [])];
  return attemptSync(() => {
    const count = db.query<{ total: number }, (string | null)[]>(`SELECT count(*) AS total ${from}`);
    let total = count.get(...args)?.total ?? 0;
    if (!total) {
      for (const fallback of contextFallbacks(query)) {
        args[0] = fallback;
        total = count.get(...args)?.total ?? 0;
        if (total) break;
      }
    }
    if (!total) return pageOf([], 0, cursor);
    const rows = db
      .query<MarkedRow, (string | null | number)[]>(
        `SELECT m.slug, highlight(${index},0,char(31),char(31)) AS identifier,
      highlight(${index},1,char(31),char(31)) AS name,
      highlight(${index},2,char(31),char(31)) AS description,
      highlight(${index},3,char(31),char(31)) AS body ${from}
      AND ${index}.rank MATCH 'bm25(4, 6, 3, 1)' ORDER BY ${ORDER[sort]}, m.slug LIMIT 6 OFFSET ?`,
      )
      .all(...args, ...(sort === "rank" ? [query, query] : []), cursor);
    return pageOf(
      rows.map((row) => group(row, offset, slug ? 12 : 3)),
      total,
      cursor,
    );
  }, "STORAGE_FAILED");
};
