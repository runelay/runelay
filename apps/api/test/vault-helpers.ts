import type {
  Page,
  SecretFieldsValueView,
  SecretVaultAccessView,
  SecretVaultsView,
  SecretVaultView,
  SecretView,
  SingleSecretValueView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { runCode } from "@/modules/gateway/services/execute.service";
import type { SecretWaitOptions } from "@/modules/secrets/types/secret.types";
import { body, call, type TestAccount } from "./helpers";

export type ReadOutcome = {
  data: (Partial<SingleSecretValueView> & Partial<SecretFieldsValueView>) | null;
  error: { code: string; message: string; details?: { requestId: string } } | null;
};

export const IMPATIENT: SecretWaitOptions = { budgetMs: 0, pollMs: 5 };

export const PATIENT: SecretWaitOptions = { budgetMs: 5_000, pollMs: 5 };

export const send = async <T>(account: TestAccount, method: string, path: string, json?: unknown) => {
  const response = await call(path, { method, cookie: account.cookie, json });
  return { status: response.status, ...(await body<T>(response)) };
};

export const createVault = (account: TestAccount, name: string, access: SecretVaultAccessView[] = []) =>
  send<SecretVaultView>(account, "POST", "/v1/secrets/vaults", { name, color: "blue", access });

export const vaultsOf = async (account: TestAccount) =>
  (await send<SecretVaultsView>(account, "GET", "/v1/secrets/vaults")).data;

export const createItem = (account: TestAccount, json: Record<string, unknown>) =>
  send<SecretView>(account, "POST", "/v1/secrets", {
    apiKeyIds: [],
    approval: "never",
    ...(json.fields ? {} : { value: "vault-value" }),
    ...json,
  });

export const itemsOf = async (account: TestAccount, search = "") =>
  (await send<Page<SecretView>>(account, "GET", `/v1/secrets${search}`)).data;

export const readAs = async (
  account: TestAccount,
  apiKeyId: string,
  args: Record<string, string>,
  secretWait = IMPATIENT,
  method = "read_secret",
) => {
  const caller = { organizationId: account.organizationId, apiKeyId, viewerId: account.userId };
  const code = `return await runelay.${method}(${JSON.stringify(args)});`;
  const output = await runCode(caller, code, { allowWrites: true, secretWait });
  return output.data?.result as ReadOutcome;
};

export const waitForRequest = async (secretId: string) => {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const found = db
      .query<{ id: string }, [string]>("SELECT id FROM secret_requests WHERE secret_id = ? AND status = 'pending'")
      .get(secretId);
    if (found) return found.id;
    await Bun.sleep(5);
  }
  throw new Error("no pending request");
};

export const requestStatus = (id: string) =>
  db.query<{ status: string }, [string]>("SELECT status FROM secret_requests WHERE id = ?").get(id)?.status;

export const approve = (account: TestAccount, id: string) =>
  send<unknown>(account, "POST", `/v1/secrets/requests/${id}/approve`);
