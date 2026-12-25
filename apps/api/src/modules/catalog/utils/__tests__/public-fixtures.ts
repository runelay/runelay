const both = (value: string) => ({ "pt-BR": value, en: value });

export const TOKEN = { name: "token", secret: true };

export const BEARER = { type: "header", name: "Authorization", prefix: "Bearer ", field: "token" };

export const publicEntry = (overrides: Record<string, unknown> = {}) => ({
  id: "acme",
  name: both("Acme"),
  description: { "pt-BR": "Contatos do Acme.", en: "Acme contacts." },
  url: "https://mcp.acme.example.org/mcp",
  icon: { light: "https://acme.example.org/l.svg", dark: "https://acme.example.org/d.svg", style: "tile" },
  auth: "oauth",
  tokenUrl: null,
  category: "sales",
  featured: false,
  origin: "official",
  homepage: null,
  requires: [] as string[],
  connection: { kind: "mcp" } as Record<string, unknown>,
  ...overrides,
});

export const openApiEntry = (connection: Record<string, unknown> = {}, overrides: Record<string, unknown> = {}) =>
  publicEntry({
    id: "api",
    url: "https://specs.example.org/api.json",
    auth: "api_key",
    fields: [TOKEN],
    connection: { kind: "openapi", baseUrl: "https://api.example.org/v1", key: BEARER, ...connection },
    ...overrides,
  });

export const publicSection = (items: unknown[], id = "dev") => ({
  id,
  title: { "pt-BR": `Seção ${id}`, en: `Section ${id}` },
  items,
});

export const publicCatalog = (items: unknown[], version = 1) => ({ version, sections: [publicSection(items)] });

export const envelope = (items: unknown[], version = 1) => ({ data: publicCatalog(items, version), error: null });
