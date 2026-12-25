export const PUBLIC_CATALOG_URL = "https://runelay.cloud/v1/catalog/public";
export const PUBLIC_CATALOG_VERSION = 1;
export const PUBLIC_CATALOG_TTL_MS = 10 * 60 * 1000;
export const PUBLIC_CATALOG_MAX_WAIT_MS = 24 * 60 * 60 * 1000;
export const PUBLIC_CATALOG_TIMEOUT_MS = 15_000;
export const PUBLIC_CATALOG_MAX_BYTES = 3 * 1024 * 1024;
export const PUBLIC_CATALOG_SETTING_KEY = "public_catalog";
export const PUBLIC_CATALOG_STATE_SETTING_KEY = "public_catalog_state";

export const SUPPORTED_REQUIREMENTS: ReadonlySet<string> = new Set(["google", "fields", "templates", "basic_auth"]);

export const SIMPLE_ICONS_HOST = "cdn.simpleicons.org";
