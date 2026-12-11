import { attemptSync } from "@runelay/shared";
import { db } from "@/db/connection";
import { SQL_NOW } from "@/shared/constants/sql.constants";

export const findSetting = (key: string) =>
  attemptSync(
    () => db.query<{ value: string }, [string]>("SELECT value FROM settings WHERE key = ?").get(key)?.value ?? null,
    "STORAGE_FAILED",
  );

export const storeSetting = (key: string, value: string) =>
  attemptSync(
    () =>
      db
        .query(
          `INSERT INTO settings (key, value) VALUES (?, ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = ${SQL_NOW}`,
        )
        .run(key, value),
    "STORAGE_FAILED",
  );

export const seedSetting = (key: string, value: string) =>
  attemptSync(() => {
    db.query("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").run(key, value);
    return db.query<{ value: string }, [string]>("SELECT value FROM settings WHERE key = ?").get(key)?.value ?? value;
  }, "STORAGE_FAILED");
