import type { CatalogConnectorView, CatalogPageView, CatalogSectionView } from "@runelay/shared";

export const nextSectionStart = ({ sections, total }: CatalogPageView, start: number) => {
  const next = start + (sections[0]?.total ?? total);
  return next < total ? next : null;
};

export const previewSections = (pages: CatalogPageView[]) => pages.flatMap(({ sections }) => sections.slice(0, 1));

export const mergeSections = (pages: CatalogPageView[]): CatalogSectionView[] => {
  const merged = new Map<string, CatalogSectionView>();
  for (const section of pages.flatMap(({ sections }) => sections)) {
    const known = merged.get(section.id);
    merged.set(section.id, known ? { ...section, items: [...known.items, ...section.items] } : section);
  }
  return [...merged.values()];
};

export const updateConnector = (page: CatalogPageView, id: string, change: Partial<CatalogConnectorView>) => ({
  ...page,
  sections: page.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => (item.id === id ? { ...item, ...change } : item)),
  })),
});
