import { fail, ok, type SourceConfig, workspaceAt } from "@runelay/shared";

export const workspaceOf = (config: SourceConfig) => (config.kind === "mcp" ? workspaceAt(config.url) : undefined);
export const loginSetting = (config: SourceConfig, choice?: boolean, previous?: boolean) => {
  if (config.kind !== "mcp")
    return choice ? fail("INVALID_INPUT", "Apenas MCP remoto permite exigir login.") : ok(false);
  const required = choice ?? previous ?? false;
  if (
    (required || workspaceAt(config.url)) &&
    Object.keys(config.headers).some((name) => name.trim().toLowerCase() === "authorization")
  )
    return fail("INVALID_INPUT", "Remova o cabeçalho Authorization para usar OAuth.");
  return ok(required);
};
