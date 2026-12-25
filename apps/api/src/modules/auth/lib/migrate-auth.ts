import { getMigrations } from "better-auth/db/migration";
import { db } from "@/db/connection";
import { auth } from "@/modules/auth/lib/better-auth";

export const migrateAuth = async () => {
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
  db.run(`UPDATE account SET accessToken = NULL, refreshToken = NULL, idToken = NULL
    WHERE accessToken IS NOT NULL OR refreshToken IS NOT NULL OR idToken IS NOT NULL`);
};
