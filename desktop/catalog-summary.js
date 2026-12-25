export const CATALOG_ICONS = 3;
export const CATALOG_PATH = `/v1/catalog?limit=${CATALOG_ICONS * 4}`;

export const catalogSummary = (data, iconOf) => {
  if (!Array.isArray(data?.sections)) return null;
  const connectors = data.sections.flatMap(({ items }) => (Array.isArray(items) ? items : [])).filter(({ installed }) => !installed);
  return {
    available: Number.isSafeInteger(data.total) && data.total >= 0 ? data.total : connectors.length,
    icons: connectors
      .map(({ name, icon }) => ({ name, icon: iconOf(icon) }))
      .filter(({ icon }) => icon)
      .slice(0, CATALOG_ICONS),
  };
};
