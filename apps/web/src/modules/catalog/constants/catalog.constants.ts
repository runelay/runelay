import type { MessageKey } from "@/lib/i18n";

export type ConnectorTab = "catalog" | "installed";

export const CONNECTOR_TITLE: Record<ConnectorTab, MessageKey> = {
  catalog: "catalog.title.catalog",
  installed: "catalog.title.installed",
};

export const SIMPLE_ICONS_URL = "https://cdn.simpleicons.org";

export const FULL_BLEED_ICONS = new Set(["/logos/conty.png", "/logos/doop.png"]);

export const CATEGORY_LABEL: Partial<Record<string, MessageKey>> = {
  productivity: "catalog.categories.productivity",
  dev: "catalog.categories.dev",
  data: "catalog.categories.data",
  design: "catalog.categories.design",
  marketing: "catalog.categories.marketing",
  sales: "catalog.categories.sales",
  finance: "catalog.categories.finance",
  support: "catalog.categories.support",
  ai: "catalog.categories.ai",
  other: "catalog.categories.other",
};

export const FEATURED_PITCH: Partial<Record<string, MessageKey>> = {
  conty: "catalog.featured.conty",
};
