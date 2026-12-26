const words = (text: string) => text.match(/[\p{L}\p{N}_]+/gu) ?? [];

const prefixes = (tokens: string[]) => tokens.map((token) => `"${token}"*`);

export const toFtsQuery = (text: string, operator: "AND" | "OR"): string | null => {
  const tokens = words(text);
  if (tokens.length === 0) return null;
  return prefixes(tokens).join(` ${operator} `);
};

export const contextQuery = (text: string) => {
  const tokens = words(text);
  if (!tokens.length) return null;
  const terms = prefixes(tokens);
  const all = terms.join(" AND ");
  if (tokens.length === 1) return { primary: all, fallback: null };
  return {
    primary: `(${all}) OR {name slug} : ^ "${tokens.join(" ")}"`,
    fallback: terms.join(" OR "),
  };
};

export const ftsSlugMatch = (slug: string) => `slug : "${slug}"`;
