import type { UpdateAgentSettingsInput } from "@runelay/shared";
import { runCode } from "@/modules/gateway/services/execute.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { call, type TestAccount } from "./helpers";

export const runAgent = async <T>(caller: GatewayCaller, code: string, allowWrites = true) => {
  const output = await runCode(caller, `return await ${code};`, { allowWrites });
  if (output.error) throw new Error(output.error.message);
  return output.data?.result as { data: T; error: { code: string; message: string } | null };
};

export const setAgentSettings = async (account: TestAccount, json: UpdateAgentSettingsInput) => {
  const response = await call("/v1/settings/agents", { method: "PATCH", cookie: account.cookie, json });
  if (!response.ok) throw new Error(`agent settings failed: ${response.status} ${await response.text()}`);
};
