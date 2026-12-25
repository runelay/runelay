import type {
  CatalogArtwork,
  CatalogAuth,
  CatalogConnectorView,
  CatalogOrigin,
  CatalogSectionView,
  GoogleService,
} from "@runelay/shared";
import type { OAuthBroker } from "@/modules/oauth/types/oauth.types";

export type FallbackEntry = Pick<CatalogConnectorView, "id" | "name" | "description" | "url" | "icon" | "auth"> & {
  tokenUrl?: string;
  featured?: boolean;
  broker?: OAuthBroker;
  googleService?: GoogleService;
};

export interface FallbackSection extends Pick<CatalogSectionView, "id" | "title"> {
  items: FallbackEntry[];
}

export interface LocalizedText {
  "pt-BR": string;
  en: string;
}

export interface CatalogField {
  name: string;
  label: LocalizedText | null;
  secret: boolean;
  choices: string[];
  default: string | null;
}

export type CatalogKey =
  | { type: "header"; name: string; prefix: string; field: string }
  | { type: "query"; name: string; field: string }
  | { type: "basic"; usernameField: string | null; passwordField: string | null };

export type CatalogTarget =
  | { kind: "mcp"; key: CatalogKey | null }
  | {
      kind: "openapi";
      baseUrl: string | null;
      key: CatalogKey | null;
      headers: Record<string, string>;
      query: Record<string, string>;
    }
  | { kind: "google"; service: GoogleService };

export interface CatalogItem {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  url: string;
  icon: string | null;
  artwork: CatalogArtwork | null;
  auth: CatalogAuth;
  tokenUrl: string | null;
  category: string | null;
  featured: boolean;
  origin: CatalogOrigin;
  homepage: string | null;
  setup: LocalizedText | null;
  fields: CatalogField[];
  target: CatalogTarget;
  broker?: OAuthBroker;
}

export interface CatalogSection {
  id: string;
  title: LocalizedText;
  items: CatalogItem[];
}

export interface HiddenEntry {
  id: string | null;
  reason: string;
}

export interface CatalogInstallOptions {
  token?: string;
  fields?: Record<string, string>;
  address?: string;
  services?: GoogleService[];
  name?: string;
}
