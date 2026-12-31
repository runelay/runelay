import { db } from "@/db/connection";
import { SQL_NOW } from "@/shared/constants/sql.constants";

export const reviewRequired = (organizationId: string) =>
  db.query("SELECT 1 FROM knowledge_settings WHERE organization_id = ? AND require_review = 1").get(organizationId) !==
  null;

export const saveReviewRequired = (organizationId: string, required: boolean, userId: string) =>
  db
    .query(
      `INSERT INTO knowledge_settings (organization_id, require_review, updated_by, updated_at)
       VALUES (?, ?, ?, ${SQL_NOW})
       ON CONFLICT(organization_id) DO UPDATE SET require_review = excluded.require_review,
         updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    )
    .run(organizationId, required ? 1 : 0, userId);
