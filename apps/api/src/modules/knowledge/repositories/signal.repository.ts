import { db } from "@/db/connection";
import { bodyStampOf, signatureOf } from "@/modules/knowledge/utils/signals";
import { foldText } from "@/shared/utils/fold-text";

const BACKFILL_BATCH = 32;

export const indexSignals = (organizationId: string, slug: string, name: string, body: string) => {
  const { topic, signal } = signatureOf(body);
  db.query(
    `UPDATE knowledge_items SET body_stamp = ?, title_stamp = ?, topic = ?, signal = ?
     WHERE organization_id = ? AND kind = 'memory' AND slug = ?`,
  ).run(bodyStampOf(slug, body), foldText(name), topic, signal, organizationId, slug);
};

export const backfillSignals = (limit = BACKFILL_BATCH): boolean => {
  const rows = db
    .query<{ organizationId: string; slug: string; name: string; body: string }, [number]>(
      `SELECT m.organization_id AS organizationId, m.slug, m.name, m.body FROM knowledge_items k
       JOIN memories m ON m.organization_id = k.organization_id AND m.slug = k.slug
       WHERE k.kind = 'memory' AND k.body_stamp IS NULL ORDER BY k.organization_id, k.slug LIMIT ?`,
    )
    .all(limit);
  db.transaction(() => {
    for (const { organizationId, slug, name, body } of rows) indexSignals(organizationId, slug, name, body);
  })();
  return rows.length === limit;
};
