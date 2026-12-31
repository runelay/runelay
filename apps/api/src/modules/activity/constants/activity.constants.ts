import type { OnboardingStepView } from "@runelay/shared";

export const RANKING_LIMIT = 10;

export const ONBOARDING_STEPS: Omit<OnboardingStepView, "done">[] = [
  { id: "source", label: "Conecte sua primeira conta", to: "/setup" },
  { id: "api_key", label: "Crie uma chave de API", to: "/setup" },
  { id: "agent", label: "Use o runelay no seu agente", to: "/setup" },
];

export const SAVED_MEMORIES_DAYS = 30;
export const DAY_MS = 86_400_000;

export const CHARS_PER_TOKEN = 4;

export const RESERVED_SOURCES = { skills: "skills", memories: "memories", runelay: "runelay" } as const;

export const PRIVATE_CALL_PREFIXES = ["read_secret:", "reveal_secret:", "create_secret:", "agent_share:"] as const;

export const NOBODY = "";

export const KEY_NAMES_BACKFILL_SETTING = "activity_key_names_backfilled";

export const ONBOARDING_CALL = `ok = 1
  AND NOT (source = '${RESERVED_SOURCES.runelay}' AND (tool LIKE 'reveal\\_secret:%' ESCAPE '\\' OR shared_kind IS NOT NULL))`;
