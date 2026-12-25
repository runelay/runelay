export const PROTECTION_TABLE = "user_protection";

export const UNLOCK_TTL_MS = 10 * 60_000;

export const CHALLENGE_TTL_MS = 2 * 60_000;

export const SETUP_CODE_TTL_MS = 10 * 60_000;

export const SETUP_CODE_RESEND_MS = 60_000;

export const SETUP_CODE_MAX_ATTEMPTS = 5;

export const SETUP_CODE_DIGITS = 8;

export const PROOF_MAX_FAILURES = 5;

export const PROOF_LOCK_MS = 15 * 60_000;

export const RECOVERY_CODE_BYTES = 16;

export const DEVICES_MAX = 20;

export const TOTP = { digits: 6, periodMs: 30_000, window: 1, secretBytes: 20, issuer: "runelay" } as const;

export const REVEAL_LIMIT_PER_MINUTE = 60;

export const SETUP_CODE_PURPOSE = "protection:setup-code";

export const PROTECTION_KEYS_MESSAGE =
  "A proteção da conta só é usada no painel ou no app, com login. Chaves de API não têm acesso.";

export const PROTECTION_ENABLED_MESSAGE =
  "A proteção já está ativa. Para mudar algo, confirme com o autenticador, um aparelho ou um código de recuperação.";

export const SETUP_PASSWORD_MESSAGE = "Esta conta tem senha: confirme com ela.";

export const SETUP_CODE_MESSAGE = "Esta conta não tem senha: peça o código que aparece no log do servidor.";

export const SETUP_CODE_WAIT_MESSAGE = "Um código acabou de ser gerado. Espere um minuto para pedir outro.";

export const TOTP_PENDING_MESSAGE = "Comece de novo: o autenticador não foi confirmado a tempo.";

export const LAST_METHOD_MESSAGE =
  "Este é o último jeito de confirmar e não sobrou código de recuperação. Adicione outro antes de remover.";

export const DEVICE_KEY_MESSAGE = "A chave do aparelho precisa ser P-256.";

export const DEVICE_TAKEN_MESSAGE = "Este aparelho já está na sua lista.";

export const DEVICES_FULL_MESSAGE = "Você chegou ao limite de aparelhos. Remova um antes de adicionar outro.";

export const setupCodeLog = (email: string, code: string) =>
  `\nrunelay: código para ativar a proteção da conta ${email}: ${code} (vale 10 minutos)\n`;
