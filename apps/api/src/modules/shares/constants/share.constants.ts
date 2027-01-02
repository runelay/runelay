import { SHARE_CIPHERTEXT_MAX, type ShareKind, type ShareValidity } from "@runelay/shared";

const HOUR_MS = 60 * 60_000;

const DAY_MS = 24 * HOUR_MS;

export const SHARE_VALIDITY_MS: Record<ShareValidity, number | null> = {
  "1h": HOUR_MS,
  "1d": DAY_MS,
  "7d": 7 * DAY_MS,
  "30d": 30 * DAY_MS,
  none: null,
};

export const SHARE_USED_KEPT_MS = 30 * DAY_MS;

export const SHARE_SWEEP_MS = 60_000;
export const SHARE_RECHECK_MS = HOUR_MS;
export const SHARE_IDLE_MS = Math.min(
  SHARE_RECHECK_MS,
  SHARE_USED_KEPT_MS,
  ...Object.values(SHARE_VALIDITY_MS).filter((duration) => duration !== null),
);

export const SHARE_LIST_LIMIT = 50;

export const SHARE_CREATE_LIMIT_PER_MINUTE = 20;

export const SHARE_OPEN_IP_LIMIT_PER_MINUTE = 30;

export const SHARE_OPEN_LINK_LIMIT_PER_MINUTE = 10;

export const SHARE_IMPORT_LIMIT_PER_MINUTE = 20;

export const SHARE_IMPORT_TIMEOUT_MS = 20_000;

export const SHARE_IMPORT_MAX_BYTES = SHARE_CIPHERTEXT_MAX.skill + 10_000;

export const SHARE_TOOLS = {
  created: (kind: ShareKind) => `share_${kind}`,
  opened: () => "open_share",
  cancelled: () => "cancel_share",
};

export const SHARE_SESSION_ONLY_MESSAGE =
  "Links de compartilhamento só são criados, vistos, cancelados e importados no painel, com login. Chaves de API não têm acesso.";

export const SHARE_PERSON_LIMIT_MESSAGE = "Você chegou ao limite de links ativos. Cancele algum para criar outro.";

export const SHARE_SETTINGS_SESSION_ONLY_MESSAGE =
  "Chaves de API não leem nem mudam os links de compartilhamento: uma pessoa faz isso no painel.";

export const SHARE_SETTINGS_FORBIDDEN_MESSAGE = "Seu cargo não permite gerenciar políticas.";

export const SHARE_TAKEN_MESSAGE = "Este link já existe. Crie de novo.";

export const AGENT_SHARE_NEEDS_KEY_MESSAGE =
  "Só um agente com chave de API de uma pessoa cria links de compartilhamento por aqui.";

export const AGENT_SHARE_UNSEALABLE_MESSAGE = "Este item não cabe num link de compartilhamento.";
