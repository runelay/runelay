import type { AssistResponse, KnowledgeDetail, KnowledgeItem, KnowledgeRef } from "@runelay/shared";

export type Params = Record<string, string | number | null | undefined>;
export function pageUrl(path: string, filters: Params, cursor: number) {
  const params = new URLSearchParams({ limit: "15", cursor: String(cursor) });
  for (const [key, value] of Object.entries(filters)) if (value != null && value !== "") params.set(key, String(value));
  return `${path}?${params}`;
}
export const canReplace = (item: KnowledgeItem, other: KnowledgeItem, eligibleException = false) =>
  item.id !== other.id &&
  !item.pinned &&
  !other.pinned &&
  other.status === "current" &&
  !other.validUntil &&
  (item.folderId === other.folderId || (eligibleException && item.folderId != null));
export const recovered = (answer: AssistResponse, ref: KnowledgeRef, id: string) =>
  answer.status === "matched" &&
  answer.items.some(
    (hit) => hit.id === id && hit.kind === ref.kind && hit.slug === ref.slug && hit.revision === ref.revision,
  );
export function triggerVerdict({ status, items }: AssistResponse, id: string, expected: boolean) {
  if (!items.some((hit) => hit.id === id)) return expected ? "missed" : "quiet";
  if (!expected) return "unwanted";
  return status === "matched" ? "triggered" : "contested";
}
export const segment = (value: string) => encodeURIComponent(value);
export const detailPath = (kind: KnowledgeRef["kind"], slug: string) => `/knowledge/items/${kind}/${segment(slug)}`;
export function requiredConnections(requirements: KnowledgeDetail["requirements"]) {
  const found = new Map<string, { name: string; state: string; operations: string[] }>();
  for (const { operation, connection } of requirements) {
    const name = operation.split(".")[0] ?? operation;
    const known = found.get(name);
    if (known) known.operations.push(operation);
    else found.set(name, { name, state: connection, operations: [operation] });
  }
  return [...found.values()];
}
