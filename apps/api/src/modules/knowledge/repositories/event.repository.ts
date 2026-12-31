import { AsyncLocalStorage } from "node:async_hooks";
import type { Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { transact } from "@/db/transact";
import { originOf } from "@/modules/knowledge/repositories/item.repository";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";

const authorship = new AsyncLocalStorage<KnowledgeCaller>();

export const writingAs = <T>(caller: KnowledgeCaller, run: () => T): T => authorship.run(caller, run);

export const authored = <T>(organizationId: string, write: () => Result<T>): Result<T> =>
  transact(() => {
    const last = db.query<{ id: number | null }, []>("SELECT MAX(id) AS id FROM knowledge_events").get()?.id ?? 0;
    const written = write();
    const author = authorship.getStore();
    if (written.error || author?.organizationId !== organizationId) return written;
    db.query(
      `UPDATE knowledge_events SET actor_id = ?, agent_id = ?, origin = ?
       WHERE id > ? AND organization_id = ? AND event IN ('created', 'edited')`,
    ).run(author.viewerId, author.apiKeyId, originOf(author), last, organizationId);
    return written;
  });

export const recordEvent = (
  caller: KnowledgeCaller,
  event: {
    event: "decision" | "review";
    outcome: string;
    itemId: string | null;
    revision?: number | null;
    audience?: number | null;
    subject?: string | null;
  },
) =>
  db
    .query(
      `INSERT INTO knowledge_events
         (organization_id, actor_id, agent_id, origin, event, item_id, revision, audience, outcome, subject)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      caller.organizationId,
      caller.viewerId,
      caller.apiKeyId,
      originOf(caller),
      event.event,
      event.itemId,
      event.revision ?? null,
      event.audience ?? null,
      event.outcome,
      event.subject ?? null,
    );
