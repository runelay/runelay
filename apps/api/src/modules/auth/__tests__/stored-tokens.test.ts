import { expect, test } from "bun:test";
import { db } from "@/db/connection";
import { ORGANIZATION_DATA_TABLES } from "@/modules/auth/constants/auth.constants";
import { auth } from "@/modules/auth/lib/better-auth";
import { migrateAuth } from "@/modules/auth/lib/migrate-auth";
import { signUp } from "../../../../test/helpers";

const TOKENS = { accessToken: "ya29.access", refreshToken: "1//refresh", idToken: "header.payload.sig" };
const EMPTY = { accessToken: null, refreshToken: null, idToken: null };

const tokensOf = (accountId: string) =>
  db.query("SELECT accessToken, refreshToken, idToken FROM account WHERE accountId = ?").get(accountId);

test("a social login stores no provider token, on the first login or a later one", async () => {
  const { userId } = await signUp("Social Tokens");
  const { internalAdapter } = await auth.$context;
  db.query("UPDATE user SET emailVerified = 1 WHERE id = ?").run(userId);
  const linked = await internalAdapter.createAccount({ userId, providerId: "google", accountId: "g-1", ...TOKENS });
  expect(tokensOf("g-1")).toEqual(EMPTY);
  await internalAdapter.updateAccount(linked.id, { ...TOKENS, scope: "openid" });
  expect(tokensOf("g-1")).toEqual(EMPTY);
  expect(db.query("SELECT scope FROM account WHERE accountId = 'g-1'").get()).toEqual({ scope: "openid" });
});

test("starting the server clears the tokens stored before and keeps the password", async () => {
  const { userId } = await signUp("Old Tokens");
  db.query("UPDATE account SET accessToken = 'a', refreshToken = 'b', idToken = 'c' WHERE userId = ?").run(userId);
  const password = () => db.query("SELECT password, accountId FROM account WHERE userId = ?").get(userId);
  const before = password();
  await migrateAuth();
  expect(password()).toEqual(before as never);
  expect(
    db
      .query("SELECT 1 FROM account WHERE accessToken IS NOT NULL OR refreshToken IS NOT NULL OR idToken IS NOT NULL")
      .all(),
  ).toEqual([]);
});

test("deleting an organization covers every table that holds its data", () => {
  const tables = db
    .query<{ name: string }, []>(
      `SELECT DISTINCT m.name FROM sqlite_master m JOIN pragma_table_info(m.name) c
       WHERE m.type = 'table' AND c.name = 'organization_id' ORDER BY m.name`,
    )
    .all()
    .map(({ name }) => name);
  expect(tables.length).toBeGreaterThan(20);
  expect(tables.filter((name) => !(ORGANIZATION_DATA_TABLES as readonly string[]).includes(name))).toEqual([]);
});
