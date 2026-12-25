import type { z } from "zod";
import type { SourceStatus } from "../sources/source.types";
import type {
  COMMUNITY_CATEGORIES,
  catalogQuerySchema,
  catalogSearchToolSchema,
  communityEntrySchema,
} from "./catalog.schema";

export type CatalogLocale = "pt-BR" | "en";

export type CatalogOrigin = "official" | "community";

export interface CatalogArtwork {
  light: string;
  dark: string;
  style: "tile" | "mark" | "silhouette";
}

export type CatalogAuth = "oauth" | "api_key" | "none";

export interface CatalogConnectorView {
  id: string;
  name: string;
  description: string;
  url: string;
  icon: string | null;
  artwork: CatalogArtwork | null;
  auth: CatalogAuth;
  tokenUrl: string | null;
  category: string | null;
  origin: CatalogOrigin;
  homepage: string | null;
  featured: boolean;
  tokenAlternative: boolean;
  installed: boolean;
  sourceName: string | null;
  status: SourceStatus | null;
}

export interface CatalogSectionView {
  id: string;
  title: string;
  total: number;
  items: CatalogConnectorView[];
}

export interface CatalogView {
  sections: CatalogSectionView[];
}

export interface CatalogCategoryView {
  id: string;
  total: number;
}

export interface CatalogPageView extends CatalogView {
  categories: CatalogCategoryView[];
  total: number;
  nextCursor: number | null;
}

export interface CatalogFieldView {
  name: string;
  label: string | null;
  secret: boolean;
  choices: string[];
  default: string | null;
}

export interface CatalogInstallView {
  id: string;
  name: string;
  auth: CatalogAuth;
  tokenUrl: string | null;
  tokenAlternative: boolean;
  setup: string | null;
  fields: CatalogFieldView[];
  address: string | null;
  confirmAddress: boolean;
}

export type CatalogQueryInput = z.output<typeof catalogQuerySchema>;

export type CatalogSearchToolInput = z.output<typeof catalogSearchToolSchema>;

export type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number];

export type CommunityEntry = z.infer<typeof communityEntrySchema>;
