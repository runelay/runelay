import { env } from "@/config/env";
import {
  PUBLIC_CATALOG_MAX_BYTES,
  PUBLIC_CATALOG_MAX_WAIT_MS,
  PUBLIC_CATALOG_SETTING_KEY,
  PUBLIC_CATALOG_STATE_SETTING_KEY,
  PUBLIC_CATALOG_TIMEOUT_MS,
  PUBLIC_CATALOG_TTL_MS,
  PUBLIC_CATALOG_URL,
} from "@/modules/catalog/constants/public-catalog.constants";
import { applyCatalog } from "@/modules/catalog/utils/catalog-index";
import { readPublicCatalog } from "@/modules/catalog/utils/public-catalog";
import { guardedFetch } from "@/modules/sources/utils/guarded-fetch";
import { readTextLimited } from "@/modules/sources/utils/read-limited";
import { findSetting, storeSetting } from "@/modules/system/repositories/settings.repository";

interface CatalogState {
  url: string;
  etag: string | null;
  nextCheckAt: number;
}

const unchecked = (): CatalogState => ({ url: env.RUNELAY_CATALOG_URL, etag: null, nextCheckAt: 0 });

let state = unchecked();
let refreshing: Promise<void> | null = null;

export const resetPublicCatalog = () => {
  state = unchecked();
  refreshing = null;
  applyCatalog(null);
};

const parseJson = (text: string | null | undefined): unknown => {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};

const applyText = (text: string | null | undefined) => {
  const envelope = parseJson(text) as { data?: unknown } | null;
  const catalog = readPublicCatalog(envelope?.data);
  if (catalog) applyCatalog(catalog.sections);
  return catalog !== null;
};

const storedState = (): CatalogState | null => {
  const stored = parseJson(findSetting(PUBLIC_CATALOG_STATE_SETTING_KEY).data) as Partial<CatalogState> | null;
  if (stored?.url !== env.RUNELAY_CATALOG_URL || typeof stored.nextCheckAt !== "number") return null;
  return {
    url: stored.url,
    etag: typeof stored.etag === "string" ? stored.etag : null,
    nextCheckAt: Math.min(stored.nextCheckAt, Date.now() + PUBLIC_CATALOG_MAX_WAIT_MS),
  };
};

const waitOf = (response: Response) => {
  const seconds = response.status === 429 ? Number(response.headers.get("retry-after")) : 0;
  return Math.min(Math.max(PUBLIC_CATALOG_TTL_MS, (seconds || 0) * 1000), PUBLIC_CATALOG_MAX_WAIT_MS);
};

const request = () => {
  const init: RequestInit = {
    headers: {
      accept: "application/json",
      "user-agent": "runelay",
      ...(state.etag ? { "if-none-match": state.etag } : {}),
    },
    signal: AbortSignal.timeout(PUBLIC_CATALOG_TIMEOUT_MS),
  };
  return state.url === PUBLIC_CATALOG_URL
    ? guardedFetch(state.url, init)
    : fetch(state.url, { ...init, redirect: "error" });
};

const load = async () => {
  const response = await request();
  state.nextCheckAt = Date.now() + waitOf(response);
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status !== 304 && response.status !== 429) return;
  } else {
    const text = await readTextLimited(response, PUBLIC_CATALOG_MAX_BYTES);
    if (!applyText(text)) return;
    if (storeSetting(PUBLIC_CATALOG_SETTING_KEY, text).error) return;
    state.etag = response.headers.get("etag");
  }
  storeSetting(PUBLIC_CATALOG_STATE_SETTING_KEY, JSON.stringify(state));
};

export const refreshPublicCatalog = async () => {
  if (!env.RUNELAY_COMMUNITY_CATALOG || Date.now() < state.nextCheckAt) return;
  refreshing ??= load()
    .catch(() => {
      state.nextCheckAt = Date.now() + PUBLIC_CATALOG_TTL_MS;
    })
    .finally(() => {
      refreshing = null;
    });
  await refreshing;
};

export const startPublicCatalog = () => {
  if (!env.RUNELAY_COMMUNITY_CATALOG) return;
  state = applyText(findSetting(PUBLIC_CATALOG_SETTING_KEY).data) ? (storedState() ?? unchecked()) : unchecked();
  void refreshPublicCatalog();
};
