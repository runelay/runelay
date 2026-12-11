import type { z } from "zod";
import type { SourceStatus } from "../sources/source.types";
import type { COMMUNITY_CATEGORIES, communityEntrySchema } from "./catalog.schema";

export type CatalogSectionId = "popular" | "dev" | "work" | "community";

export type CatalogAuth = "oauth" | "api_key" | "none";

export interface CatalogConnectorView {
  id: string;
  name: string;
  description: string;
  url: string;
  icon: string | null;
  auth: CatalogAuth;
  tokenUrl: string | null;
  featured: boolean;
  installed: boolean;
  sourceName: string | null;
  status: SourceStatus | null;
}

export interface CatalogSectionView {
  id: CatalogSectionId;
  title: string;
  items: CatalogConnectorView[];
}

export interface CatalogView {
  sections: CatalogSectionView[];
}

export type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number];

export type CommunityEntry = z.infer<typeof communityEntrySchema>;
