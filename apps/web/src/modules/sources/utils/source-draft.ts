import type { GoogleConfig, OAuthClientInput, SourceConfig, SourceView } from "@runelay/shared";
import type { DraftKind, SourceDraft } from "@/modules/sources/schemas/source-draft.schema";
import { formatCommandLine } from "@/modules/sources/utils/command-line";
import { formatKeyValueLines } from "@/modules/sources/utils/key-value-lines";

const EMPTY_DRAFT: SourceDraft = {
  kind: "mcp",
  url: "",
  command: "",
  spec: "",
  baseUrl: "",
  headers: "",
  query: {},
  env: "",
  requireOAuth: false,
  oauthClientId: "",
  oauthClientSecret: "",
  oauthClientScopes: "",
};

export const emptyDraft = (kind: DraftKind = "mcp"): SourceDraft => ({ ...EMPTY_DRAFT, kind });

export const draftFromConfig = (config: Exclude<SourceConfig, GoogleConfig>): SourceDraft => {
  if (config.kind === "stdio") {
    return {
      ...EMPTY_DRAFT,
      kind: "stdio",
      command: formatCommandLine([config.command, ...config.args]),
      env: formatKeyValueLines(config.env, "="),
    };
  }
  if (config.kind === "openapi") {
    return {
      ...EMPTY_DRAFT,
      kind: "openapi",
      spec: config.spec,
      baseUrl: config.baseUrl ?? "",
      headers: formatKeyValueLines(config.headers, ": "),
      query: config.query,
    };
  }
  return { ...EMPTY_DRAFT, url: config.url, headers: formatKeyValueLines(config.headers, ": ") };
};

export const draftFromSource = (source: SourceView, config: Exclude<SourceConfig, GoogleConfig>): SourceDraft => ({
  ...draftFromConfig(config),
  requireOAuth: source.requireOAuth ?? false,
  oauthClientId: source.oauthClientId ?? "",
  oauthClientScopes: source.oauthClientScopes.join("\n"),
});

type OAuthClientDraft = Pick<SourceDraft, "oauthClientId" | "oauthClientSecret" | "oauthClientScopes">;

export const oauthClientFromFields = (fields: OAuthClientDraft): OAuthClientInput | undefined => {
  const clientId = fields.oauthClientId.trim();
  const clientSecret = fields.oauthClientSecret.trim();
  const scopes = fields.oauthClientScopes.split(/[\s,]+/).filter(Boolean);
  if (!clientId) return undefined;
  return { clientId, ...(clientSecret ? { clientSecret } : {}), ...(scopes.length ? { scopes } : {}) };
};

export const oauthClientFromDraft = (draft: SourceDraft): OAuthClientInput | undefined =>
  draft.kind === "mcp" ? oauthClientFromFields(draft) : undefined;

export const hasStoredClient = (draft: SourceDraft, current?: Pick<SourceView, "config" | "oauthClientId">) =>
  Boolean(
    current?.config.kind === "mcp" &&
    draft.kind === "mcp" &&
    current.config.url === draft.url.trim() &&
    current.oauthClientId &&
    current.oauthClientId === draft.oauthClientId.trim(),
  );

export const oauthClientChange = (
  draft: SourceDraft,
  current: Pick<SourceView, "config" | "oauthClientId" | "oauthClientScopes">,
  next: OAuthClientInput | undefined = oauthClientFromDraft(draft),
): OAuthClientInput | null | undefined => {
  if (!next) return current.oauthClientId ? null : undefined;
  const unchanged =
    (current.config.kind === "google" ? next.clientId === current.oauthClientId : hasStoredClient(draft, current)) &&
    !next.clientSecret &&
    (next.scopes ?? []).join(" ") === current.oauthClientScopes.join(" ");
  return unchanged ? undefined : next;
};
