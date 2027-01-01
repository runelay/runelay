import {
  type AddConnectionToolInput,
  type AgentConnectionView,
  type CatalogMatchView,
  type CatalogSearchToolInput,
  type ConnectionSecretRef,
  type CreateSourceInput,
  createSourceSchema,
  DEFAULT_CATALOG_LOCALE,
  fail,
  ok,
  type ReadSecretInput,
  type Result,
  type SourceConfig,
  type SourceView,
  type Visibility,
} from "@runelay/shared";
import { z } from "zod";
import { env } from "@/config/env";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { findCatalogItem, installCatalogItem, listCatalog } from "@/modules/catalog/services/catalog.service";
import { refreshPublicCatalog } from "@/modules/catalog/services/public-catalog.service";
import { usesFallbackCatalog } from "@/modules/catalog/utils/catalog-index";
import { listSourceTools } from "@/modules/connectors/services/connection.service";
import { CODEMODE_MESSAGES, READ_SECRET_TOOL } from "@/modules/gateway/constants/codemode.constants";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { OAUTH_DONE_PATH } from "@/modules/oauth/constants/oauth.constants";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { readApprovedSecrets } from "@/modules/secrets/services/secret-gate.service";
import type { SecretWait } from "@/modules/secrets/types/secret.types";
import { checkSourcePolicy } from "@/modules/sources/services/source-policy.service";
import {
  createSource,
  ensureSourceNameFree,
  newConnectionVisibility,
  removeSource,
} from "@/modules/sources/services/source.service";
import type { SourceActor } from "@/modules/sources/types/source-policy.types";

const SECRET_FIELD = /auth|cookie|token|secret|password|key/i;

const NO_SECRETS: ReadonlyMap<string, string> = new Map();

const agentActor = ({ viewerId }: GatewayCaller): SourceActor => ({ authMethod: "api_key", role: null, viewerId });

export const authorizeUrlOf = (name: string) => `${env.PUBLIC_URL}${OAUTH_DONE_PATH}/${encodeURIComponent(name)}`;

export const searchCatalog = async (
  organizationId: string,
  input: CatalogSearchToolInput,
  viewerId: string | null,
): Promise<Result<CatalogMatchView[]>> => {
  if (usesFallbackCatalog()) await refreshPublicCatalog();
  const listed = listCatalog(organizationId, { ...input, locale: DEFAULT_CATALOG_LOCALE }, viewerId);
  if (listed.error) return listed;
  const matches = listed.data.sections.flatMap((section) =>
    section.items.map(({ id, name, description, auth, url, installed, sourceName }) => ({
      id,
      name,
      description,
      auth,
      url,
      installed,
      sourceName,
    })),
  );
  return ok([...new Map(matches.map((match) => [match.id, match])).values()]);
};

const connectionOutcome = async (organizationId: string, view: SourceView): Promise<Result<AgentConnectionView>> => {
  const { name, status } = view;
  if (status === "needs_auth") return ok({ status, name, authorizeUrl: authorizeUrlOf(name) });
  if (status !== "ok") return ok({ status: "error", name, error: view.error });
  const tools = await listSourceTools({ organizationId, name });
  return ok({ status: "connected", name, tools: tools.data?.map((tool) => tool.name) ?? [] });
};

const refKey = ({ name, vault, field }: ReadSecretInput) => JSON.stringify([name, vault ?? null, field ?? null]);

const readSecretRefs = async (
  { organizationId, apiKeyId, viewerId }: GatewayCaller,
  refs: ReadSecretInput[],
  destination: string,
  destinationShared: boolean,
  wait: SecretWait,
  recheck: () => Result<null>,
): Promise<Result<ReadonlyMap<string, string>>> => {
  if (refs.length === 0) return ok(NO_SECRETS);
  if (!apiKeyId) return fail("FORBIDDEN", CODEMODE_MESSAGES.connectionSecretNeedsKey);
  const startedAt = performance.now();
  const read = await readApprovedSecrets({
    organizationId,
    apiKeyId,
    refs,
    singleValue: true,
    destination,
    destinationShared,
    wait,
    recheck,
  });
  const durationMs = performance.now() - startedAt;
  for (const name of new Set(refs.map((ref) => ref.name)))
    recordToolCall({
      organizationId,
      apiKeyId,
      callerUserId: viewerId,
      source: RESERVED_SOURCES.runelay,
      tool: `${READ_SECRET_TOOL}:${name}`,
      ok: !read.error,
      errorCode: read.error?.code ?? null,
      durationMs,
    });
  if (read.error) return read;
  const values = new Map<string, string>();
  for (const [index, ref] of refs.entries()) {
    const secret = read.data[index];
    if (secret && "value" in secret) values.set(refKey(ref), secret.value);
  }
  return ok(values);
};

const resolveSecretRefs = (refs: Record<string, ConnectionSecretRef>, values: ReadonlyMap<string, string>) =>
  Object.fromEntries(
    Object.entries(refs).map(([target, { secret, vault, field, prefix = "" }]) => [
      target,
      `${prefix}${values.get(refKey({ name: secret, vault, field })) ?? ""}`,
    ]),
  );

const destinationOf = (config: SourceConfig): Result<string> => {
  const address = config.kind === "mcp" ? config.url : config.kind === "openapi" ? config.baseUrl : null;
  const host = URL.parse(address ?? "")?.host;
  return host ? ok(host) : fail("INVALID_INPUT", CODEMODE_MESSAGES.connectionSecretNeedsAddress);
};

const configOf = (input: AddConnectionToolInput, headers: Record<string, string>, query: Record<string, string>) =>
  input.kind === "mcp"
    ? { kind: input.kind, url: input.url, headers }
    : { kind: input.kind, spec: input.specUrl, baseUrl: input.baseUrl ?? null, headers, query };

const sourceInputOf = (
  input: AddConnectionToolInput,
  secrets: ReadonlyMap<string, string>,
  visibility: Visibility | undefined,
): Result<CreateSourceInput> => {
  const headers = { ...input.headers, ...resolveSecretRefs(input.secretHeaders, secrets) };
  const query = { ...input.query, ...resolveSecretRefs(input.secretQuery, secrets) };
  const parsed = createSourceSchema.safeParse({
    name: input.name,
    config: configOf(input, headers, query),
    requireOAuth: input.requireOAuth,
    visibility,
  });
  return parsed.success ? ok(parsed.data) : fail("INVALID_INPUT", z.prettifyError(parsed.error));
};

export const addConnection = async (
  caller: GatewayCaller,
  input: AddConnectionToolInput,
  secretWait: SecretWait,
): Promise<Result<AgentConnectionView>> => {
  const { organizationId, viewerId } = caller;
  const actor = agentActor(caller);
  const ensureCreatable = (): Result<null> => {
    const allowed = ensurePermission(organizationId, viewerId, "connections.create");
    return allowed.error ? allowed : ensureSourceNameFree({ organizationId, name: input.name });
  };
  const creatable = ensureCreatable();
  if (creatable.error) return creatable;
  const plain = [...Object.keys(input.headers), ...Object.keys(input.query)].find((field) => SECRET_FIELD.test(field));
  if (plain) return fail("INVALID_INPUT", CODEMODE_MESSAGES.plainConnectionSecret(plain));
  const visibility = newConnectionVisibility(organizationId, viewerId);
  if (visibility.error) return visibility;
  const draft = sourceInputOf(input, NO_SECRETS, visibility.data);
  if (draft.error) return draft;
  const policy = await checkSourcePolicy(draft.data.config, actor);
  if (policy.error) return policy;
  const refs = [...Object.values(input.secretHeaders), ...Object.values(input.secretQuery)].map(
    ({ secret, vault, field }): ReadSecretInput => ({ name: secret, vault, field }),
  );
  const uniqueRefs = [...new Map(refs.map((ref) => [refKey(ref), ref])).values()];
  const destination = refs.length === 0 ? ok("") : destinationOf(draft.data.config);
  if (destination.error) return destination;
  const secrets = await readSecretRefs(
    caller,
    uniqueRefs,
    destination.data,
    visibility.data !== "private",
    secretWait,
    ensureCreatable,
  );
  if (secrets.error) return secrets;
  const source = sourceInputOf(input, secrets.data, visibility.data ?? "shared");
  if (source.error) return source;
  const created = await createSource(organizationId, source.data, actor, { createOnly: true });
  return created.error ? created : connectionOutcome(organizationId, created.data);
};

export const installCatalog = async (
  caller: GatewayCaller,
  { id, name }: { id: string; name?: string },
): Promise<Result<AgentConnectionView>> => {
  const { organizationId, viewerId } = caller;
  const allowed = ensurePermission(organizationId, viewerId, "connections.create");
  if (allowed.error) return allowed;
  const item = await findCatalogItem(id);
  if (item.error) return item;
  if (item.data.auth === "api_key")
    return fail("INVALID_INPUT", CODEMODE_MESSAGES.catalogNeedsKey(`${env.PUBLIC_URL}/connectors`));
  const installed = await installCatalogItem(organizationId, id, agentActor(caller), { name });
  return installed.error ? installed : connectionOutcome(organizationId, installed.data);
};

export const removeConnection = ({ organizationId, viewerId }: GatewayCaller, name: string) =>
  removeSource({ organizationId, name }, viewerId);
