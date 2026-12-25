import type { AccountSessionView } from "@runelay/shared";
import { db } from "@/db/connection";

type SessionRow = Omit<AccountSessionView, "current">;

export const listSessionRows = (userId: string): SessionRow[] =>
  db
    .query<SessionRow, [string]>(
      `SELECT id, NULLIF(userAgent, '') AS userAgent, NULLIF(ipAddress, '') AS ipAddress, createdAt,
         updatedAt AS lastUsedAt, expiresAt
       FROM "session" WHERE userId = ? AND julianday(expiresAt) > julianday('now')
       ORDER BY updatedAt DESC, id`,
    )
    .all(userId);

export const deleteSessionRow = (userId: string, id: string) =>
  db.query(`DELETE FROM "session" WHERE userId = ? AND id = ?`).run(userId, id).changes > 0;

export const deleteOtherSessionRows = (userId: string, currentId: string) =>
  db.query(`DELETE FROM "session" WHERE userId = ? AND id != ?`).run(userId, currentId).changes;
