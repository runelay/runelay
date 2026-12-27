import type { MessageKey } from "@/lib/i18n";
import { CLIENT_SNIPPETS } from "@/modules/api-keys/constants/client-snippets.constants";
import type { SetupStepId } from "@/modules/setup/types/setup.types";

export const SETUP_STEPS = [
  { id: "desktop", title: "setup.steps.desktop.title" },
  { id: "agents", title: "setup.steps.agents.title" },
  { id: "accounts", title: "setup.steps.accounts.title" },
] as const;

export const DESKTOP_VARIANT_STEPS: SetupStepId[] = ["agents", "accounts"];

export const AGENT_POLL_MS = 3000;

export const KEY_PLACEHOLDER = "YOUR_RUNELAY_KEY";

export const MANUAL_CLIENT = "manual";

export const CURSOR_KEY_PREFIX = "Cursor";

export const MANUAL_SNIPPETS = CLIENT_SNIPPETS.filter((snippet) => !("labelKey" in snippet));
export const SETUP_CLIENTS = [...MANUAL_SNIPPETS.map(({ client }) => client), MANUAL_CLIENT, "terminal"] as const;
export type SetupClient = (typeof SETUP_CLIENTS)[number];

export const DESKTOP_KEY_NAME = "runelay desktop";

export const DESKTOP_RETRY_CHECKS = ["leftover_memories", "skills"];

export const GUIDES_URL = "https://runelay.com/guides/";

const snippetLogo = (client: string) => CLIENT_SNIPPETS.find((snippet) => snippet.client === client)?.logo ?? null;

const singleLogo = (path: string) => ({ light: path, dark: path });

export const AGENT_LOGOS: Record<string, { light: string; dark: string; scale?: number } | null> = {
  claude: snippetLogo("Claude Code"),
  codex: snippetLogo("Codex"),
  grok: snippetLogo("Grok"),
  cursor: snippetLogo("Cursor"),
  gemini: snippetLogo("Gemini"),
  antigravity: snippetLogo("Antigravity"),
  opencode: snippetLogo("OpenCode"),
  kimi: singleLogo("/logos/kimi.png"),
  hermes: singleLogo("/logos/hermes.png"),
  openclaw: singleLogo("/logos/openclaw.png"),
  mausbot: singleLogo("/logos/mausbot.png"),
};

export const DESKTOP_ERROR_MESSAGES: Record<string, MessageKey> = {
  unsupported: "setup.desktop.errors.unsupported",
  missing_key: "setup.desktop.errors.missingKey",
  cli_failed: "setup.desktop.errors.cliFailed",
  UNAUTHORIZED: "setup.desktop.errors.unauthorized",
  RATE_LIMITED: "setup.desktop.errors.rateLimited",
  CONNECTION_FAILED: "setup.desktop.errors.unreachable",
  UPSTREAM_FAILED: "setup.desktop.errors.unreachable",
};
