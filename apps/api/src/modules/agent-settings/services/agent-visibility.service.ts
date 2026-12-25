import { fail, type ImportResultView, ok, type Result, type Visibility } from "@runelay/shared";
import {
  findAgentItemsVisibility,
  findStoredVisibilities,
} from "@/modules/agent-settings/repositories/agent-settings.repository";
import type { AgentItemsTable, ItemAuthor } from "@/modules/agent-settings/types/agent-settings.types";
import { PRIVATE_OWNER_REQUIRED_MESSAGE } from "@/modules/organizations/constants/team.constants";

const mustStayPrivate = ({ organizationId, viewerId, authMethod }: ItemAuthor): Result<boolean> => {
  if (authMethod === "session") return ok(false);
  if (!viewerId) return fail("FORBIDDEN", PRIVATE_OWNER_REQUIRED_MESSAGE);
  const setting = findAgentItemsVisibility(organizationId, viewerId);
  return setting.error ? setting : ok(setting.data === "private");
};

export const newItemVisibility = (
  author: ItemAuthor,
  requested: Visibility | undefined,
): Result<Visibility | undefined> => {
  const restricted = mustStayPrivate(author);
  if (restricted.error) return restricted;
  if (!restricted.data) return ok(requested);
  return requested === "shared" ? fail("AGENT_SHARING_DISABLED") : ok("private");
};

export const itemVisibility = (
  author: ItemAuthor,
  table: AgentItemsTable,
  slug: string,
  requested: Visibility | undefined,
): Result<Visibility | undefined> => {
  const stored = findStoredVisibilities(table, author.organizationId, [slug]);
  if (stored.error) return stored;
  const current = stored.data.get(slug);
  if (!current) return newItemVisibility(author, requested);
  if (current === "shared" || requested !== "shared") return ok(requested);
  const allowed = newItemVisibility(author, requested);
  return allowed.error ? allowed : ok(requested);
};

export const allowSharing = (
  author: ItemAuthor,
  table: AgentItemsTable,
  slugs: string[],
  requested: Visibility | undefined,
): Result<null> => {
  if (requested !== "shared") return ok(null);
  const stored = findStoredVisibilities(table, author.organizationId, slugs);
  if (stored.error) return stored;
  if (slugs.every((slug) => stored.data.get(slug) === "shared")) return ok(null);
  const allowed = newItemVisibility(author, requested);
  return allowed.error ? allowed : ok(null);
};

export const importVisibility = <T extends { slug: string; visibility?: Visibility }>(
  author: ItemAuthor,
  table: AgentItemsTable,
  items: T[],
): Result<{ items: T[]; keptPrivate: string[] }> => {
  const restricted = mustStayPrivate(author);
  if (restricted.error) return restricted;
  if (!restricted.data) return ok({ items, keptPrivate: [] });
  const stored = findStoredVisibilities(
    table,
    author.organizationId,
    items.map(({ slug }) => slug),
  );
  if (stored.error) return stored;
  const isNew = ({ slug }: T) => !stored.data.has(slug);
  if (items.some((item) => isNew(item) && item.visibility === "shared")) return fail("AGENT_SHARING_DISABLED");
  return ok({
    items: items.map((item) => (isNew(item) ? { ...item, visibility: "private" } : item)),
    keptPrivate: items.filter((item) => isNew(item) && !item.visibility).map(({ slug }) => slug),
  });
};

export const reportPrivate = (result: Result<ImportResultView>, candidates: string[]): Result<ImportResultView> => {
  if (result.error) return result;
  const keptPrivate = candidates.filter((slug) => !result.data.skipped.includes(slug));
  return keptPrivate.length === 0 ? result : ok({ ...result.data, keptPrivate });
};
