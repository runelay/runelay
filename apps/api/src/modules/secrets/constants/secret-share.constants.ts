import type { ShareValidity } from "@runelay/shared";
import { secretLevel } from "@/modules/secrets/utils/secret-access";

const HOUR_MS = 60 * 60_000;

const DAY_MS = 24 * HOUR_MS;

export const SHARE_VALIDITY_MS: Record<ShareValidity, number> = {
  "1h": HOUR_MS,
  "1d": DAY_MS,
  "7d": 7 * DAY_MS,
  "30d": 30 * DAY_MS,
};

export const SHARE_USED_KEPT_MS = 30 * DAY_MS;

export const SHARE_SWEEP_MS = 60_000;

export const SHARE_LIST_LIMIT = 50;

export const SHARE_CREATE_LIMIT_PER_MINUTE = 20;

export const SHARE_OPEN_IP_LIMIT_PER_MINUTE = 30;

export const SHARE_OPEN_LINK_LIMIT_PER_MINUTE = 10;

export const SHARE_TOOLS = { created: "share_secret", opened: "open_share", cancelled: "cancel_share" } as const;

export const SHARE_SETTINGS_SESSION_ONLY_MESSAGE =
  "Chaves de API não leem nem mudam os links de compartilhamento: uma pessoa faz isso no painel.";

export const SHARE_SETTINGS_FORBIDDEN_MESSAGE = "Seu cargo não permite gerenciar políticas.";

export const SHARE_TAKEN_MESSAGE = "Este link já existe. Crie de novo.";

const CREATOR_CAN_SHARE = `EXISTS (
    SELECT 1 FROM user_secrets s
    JOIN member m ON m.organizationId = s.organization_id AND m.userId = secret_shares.creator_id
    WHERE s.organization_id = secret_shares.organization_id AND s.id = secret_shares.secret_id
      AND (${secretLevel("s", "secret_shares.creator_id")}) = 'edit')
  AND NOT EXISTS (SELECT 1 FROM organization_share_settings o
    WHERE o.organization_id = secret_shares.organization_id AND o.secret_links = 0)`;

export const SHARE_KEPT = `(CASE WHEN ciphertext IS NULL THEN opened_at > $usedSince ELSE expires_at > $now END
  AND ${CREATOR_CAN_SHARE})`;
