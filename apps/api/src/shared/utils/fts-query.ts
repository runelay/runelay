import { foldText } from "./fold-text";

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
  return tokens.length === 1 ? all : `(${all}) OR {name slug} : ^ "${tokens.join(" ")}"`;
};

const functionWords = new Set(
  "a o as os um uma de da do das dos em no na nos nas com me se eu ele ela pra ja para por ao aos e que qual quais como onde quando quem quanto quantos meu meus minha minhas posso pode preciso consigo fica ficam esta estao".split(
    " ",
  ),
);

const aliases = [
  ["painel", "dashboard"],
  ["aplicativo", "app"],
  ["arquivo", "file", "documento"],
  ["agenda", "calendario", "calendar"],
  ["chave", "credencial", "key"],
  ["copia", "backup"],
  ["servidor", "server"],
  ["repositorio", "repository", "repo"],
  ["senha", "password"],
  ["equipe", "team"],
  ["fatura", "invoice"],
  ["publicar", "publicacao", "deploy"],
  ["permissao", "acesso", "access"],
  ["conectar", "conexao", "conector"],
  ["configurar", "configuracao", "settings"],
  ["excluir", "apagar", "remover"],
];

const stem = (term: string) =>
  ["server", "calendar", "access"].includes(term)
    ? term
    : term
        .replace(/^([a-z]{4,})ais$/, "$1al")
        .replace(/^([a-z]{4,}?)(?:acoes|acao|oes|ando|endo|indo|ar|er|ir|ou|s)$/, "$1");
const prefix = (term: string) => `"${term}"*`;
const vocabulary = new Map<string, string>();
const corrections = new Map<string, string>();
for (const group of aliases) {
  const clause = `(${[...new Set(group.map(stem))].map(prefix).join(" OR ")})`;
  for (const word of group) {
    vocabulary.set(stem(word), clause);
    if (word.length < 7) continue;
    for (let i = 1; i < word.length; i++) {
      const left = word.slice(0, i);
      const right = word.slice(i + 1);
      corrections.set(left + right, word);
      corrections.set(word.slice(0, i - 1) + word.charAt(i) + word.charAt(i - 1) + right, word);
    }
  }
}

export const contextFallbacks = (query: string): string[] => {
  const tokens = words(query);
  if (tokens.length < 2) return [];
  const partial = prefixes(tokens).join(" OR ");
  if (tokens.length > 16) return [partial];
  const folded = tokens.map(foldText);
  const useful = folded.filter((word) => !functionWords.has(word)).map((word) => corrections.get(word) ?? word);
  if (
    !useful.length ||
    (useful.length === tokens.length && useful.every((word, i) => word === folded[i])) ||
    !useful.every((word) => /^[a-z]+$/.test(word))
  )
    return [partial];
  const terms = new Set<string>();
  const partialTerms = new Set<string>();
  for (const word of useful) {
    const root = stem(word);
    const alternatives = vocabulary.get(root);
    terms.add(alternatives ?? prefix(root));
    partialTerms.add(alternatives ?? prefix(/[aei]r$/.test(word) ? word : root));
  }
  if (terms.size === 1) return [...terms];
  return [[...terms].join(" AND "), [...partialTerms].join(" OR ")];
};

export const ftsSlugMatch = (slug: string) => `slug : "${slug}"`;
