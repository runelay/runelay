import type { CreateMemoryInput } from "../memories/memory.types";
import type { CreateSecretInput } from "../secrets/secret.types";
import type { CreateSkillInput } from "../skills/skill.types";
import type { ShareKind, SharePayload } from "./share.types";

interface ImportedItems {
  secret: CreateSecretInput;
  memory: CreateMemoryInput;
  skill: CreateSkillInput;
}

const NAME_MAX = { secret: 64, memory: 120, skill: 120 } as const satisfies Record<ShareKind, number>;

const freeName = (kind: ShareKind, name: string, attempt: number) => {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-");
  const suffix = attempt > 1 ? `-${attempt}` : "";
  const cut = base.slice(0, NAME_MAX[kind] - suffix.length).replace(/^-|-$/g, "");
  return `${cut || kind}${suffix}`;
};

const BUILDERS: {
  [Kind in ShareKind]: (payload: SharePayload<Kind>, name: string, receivedFrom: string) => ImportedItems[Kind];
} = {
  secret: ({ name: _, ...payload }, name, receivedFrom) => ({
    ...payload,
    name,
    receivedFrom,
    vaultId: null,
    apiKeyIds: [],
    approval: "hour",
  }),
  memory: (payload, slug, receivedFrom) => ({
    ...payload,
    slug,
    receivedFrom,
    pinned: false,
    visibility: "private",
  }),
  skill: (payload, slug, receivedFrom) => ({
    ...payload,
    slug,
    receivedFrom,
    enabled: false,
    visibility: "private",
  }),
};

export const importedItem = <Kind extends ShareKind>(
  kind: Kind,
  payload: SharePayload<Kind>,
  { host, attempt = 1 }: { host: string; attempt?: number },
): ImportedItems[Kind] => BUILDERS[kind](payload, freeName(kind, payload.name, attempt), host);
