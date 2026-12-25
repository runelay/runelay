import {
  type AddConnectionToolInput,
  type AgentConnectionView,
  type CatalogMatchView,
  type ConnectionSecretRef,
  type CreateSourceInput,
  createSourceSchema,
  fail,
  ok,
  type Result,
  type SourceView,
} from "@runelay/shared";
import { z } from "zod";
import { env } from "@/config/env";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { installCatalogItem, listCatalog } from "@/modules/catalog/services/catalog.service";
import { refreshCommunityCatalog } from "@/modules/catalog/services/community-catalog.service";
import { listSourceTools } from "@/modules/connectors/services/connection.service";
import { CODEMODE_MESSAGES, READ_SECRET_TOOL } from "@/modules/gateway/constants/codemode.constants";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { OAUTH_DONE_PATH } from "@/modules/oauth/constants/oauth.constants";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { readApprovedSecrets } from "@/modules/secrets/services/secret-gate.service";
import type { SecretWait } from "@/modules/secrets/types/secret.types";
import { createSource, ensureSourceNameFree, removeSource } from "@/modules/sources/services/source.service";
import { checkSourcePolicy } from "@/modules/sources/services/source-policy.service";
import type { SourceActor } from "@/modules/sources/types/source-policy.types";

const SECRET_FIELD = /auth|cookie|token|secret|password|key/i;

const NO_SECRETS: ReadonlyMap<string, string> = new Map();

const agentActor = ({ viewerId }: GatewayCaller): SourceActor => ({ authMethod: "api_key", role: null, viewerId });

export const authorizeUrlOf = (name: string) => `${env.PUBLIC_URL}${OAUTH_DONE_PATH}/${encodeURIComponent(name)}`;

export const searchCatalog = async (organizationId: string, query?: string): Promise<Result<CatalogMatchView[]>> => {
  await refreshCommunityCatalog();
  const listed = await listCatalog(organizationId, query);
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

const readSecretRefs = async (
  { organizationId, apiKeyId, viewerId }: GatewayCaller,
  names: string[],
  wait: SecretWait,
  recheck: () => Result<null>,
): Promise<Result<ReadonlyMap<string, string>>> => {
  if (names.length === 0) return ok(NO_SECRETS);
  if (!apiKeyId) return fail("FORBIDDEN", CODEMODE_MESSAGES.connectionSecretNeedsKey);
  const startedAt = performance.now();
  const read = await readApprovedSecrets({ organizationId, apiKeyId, names, wait, recheck });
  const durationMs = performance.now() - startedAt;
  for (const name of names)
    recordToolCall({
      organizationId,
      apiKeyId,
      callerUserId: viewerId,
      source: RESERVED_SOURCES.runelay,
      tool: `${READ_SECRET_TOOL}:${name}`,
      ok: !read.error,
      durationMs,
    });
  return read.error ? read : ok(new Map(read.data.map(({ name, value }) => [name, value] as const)));
};

const resolveSecretRefs = (refs: Record<string, ConnectionSecretRef>, values: ReadonlyMap<string, string>) =>
  Object.fromEntries(
    Object.entries(refs).map(([field, { secret, prefix = "" }]) => [field, `${prefix}${values.get(secret) ?? ""}`]),
  );

const configOf = (input: AddConnectionToolInput, headers: Record<string, string>, query: Record<string, string>) =>
  input.kind === "mcp"
    ? { kind: input.kind, url: input.url, headers }
    : { kind: input.kind, spec: input.specUrl, baseUrl: input.baseUrl ?? null, headers, query };

const sourceInputOf = (
  input: AddConnectionToolInput,
  secrets: ReadonlyMap<string, string>,
): Result<CreateSourceInput> => {
  const headers = { ...input.headers, ...resolveSecretRefs(input.secretHeaders, secrets) };
  const query = { ...input.query, ...resolveSecretRefs(input.secretQuery, secrets) };
  const parsed = createSourceSchema.safeParse({ name: input.name, config: configOf(input, headers, query) });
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
  const draft = sourceInputOf(input, NO_SECRETS);
  if (draft.error) return draft;
  const policy = await checkSourcePolicy(draft.data.config, actor);
  if (policy.error) return policy;
  const refs = [...Object.values(input.secretHeaders), ...Object.values(input.secretQuery)];
  const names = [...new Set(refs.map(({ secret }) => secret))];
  const secrets = await readSecretRefs(caller, names, secretWait, ensureCreatable);
  if (secrets.error) return secrets;
  const source = sourceInputOf(input, secrets.data);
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
  const installed = await installCatalogItem(organizationId, id, agentActor(caller), { name });
  return installed.error ? installed : connectionOutcome(organizationId, installed.data);
};

export const removeConnection = async ({ organizationId, viewerId }: GatewayCaller, name: string) => {
  const allowed = ensurePermission(organizationId, viewerId, "connections.delete");
  return allowed.error ? allowed : removeSource({ organizationId, name }, viewerId);
};
