import type { FallbackSection } from "@/modules/catalog/types/catalog.types";

export const communityEntry = (overrides: Record<string, unknown> = {}) => ({
  $schema: "../community.schema.json",
  id: "acme-crm",
  name: "Acme CRM",
  description: { en: "Contacts, deals and notes from Acme.", "pt-BR": "Contatos, negócios e notas do Acme." },
  url: "https://mcp.acme-crm.example.org/mcp",
  auth: "oauth",
  tokenUrl: null,
  icon: "https://acme-crm.example.org/logo.svg",
  category: "productivity",
  homepage: "https://acme-crm.example.org",
  repository: null,
  tools: ["list_contacts", "create_deal"],
  submittedBy: { name: "Jane", github: "jane" },
  addedAt: "2026-12-11",
  ...overrides,
});

export const communityFile = (overrides: Record<string, unknown> = {}, name?: string) => {
  const entry = communityEntry(overrides);
  return { name: name ?? `${entry.id}.json`, content: JSON.stringify(entry, null, 2) };
};

export const builtInCatalog: FallbackSection[] = [
  {
    id: "dev",
    title: "Para desenvolver",
    items: [
      {
        id: "deepwiki",
        name: "DeepWiki",
        description: "Docs.",
        url: "https://mcp.deepwiki.com/mcp",
        icon: "deepwiki",
        auth: "none",
      },
    ],
  },
];
