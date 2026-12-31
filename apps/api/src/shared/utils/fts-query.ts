import { foldText } from "./fold-text";
import { semanticQuery } from "./semantic-search";

export const words = (text: string) => text.match(/[\p{L}\p{N}_]+/gu) ?? [];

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

const LONGEST_QUESTION = 20;

export const functionWords = new Set(
  "a o as os um uma de da do das dos em no na nos nas com me se eu ele ela pra ja para por ao aos e que qual quais como onde quando quem quanto quantos meu meus minha minhas posso pode preciso consigo fica ficam esta estao".split(
    " ",
  ),
);

export const aliases = [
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

export const stem = (term: string) =>
  ["server", "calendar", "access"].includes(term)
    ? term
    : term
        .replace(/^([a-z]{4,})ais$/, "$1al")
        .replace(/^([a-z]{4,}?)(?:acoes|acao|oes|ando|endo|indo|ar|er|ir|ou|s)$/, "$1");
const prefix = (term: string) => `"${term}"*`;
const vocabulary = new Map<string, string>();
export const corrections = new Map<string, string>();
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

const concepts = [
  [
    ["perdi", "perdeu", "esquec*", "bloquead*", "trancad*"],
    ["acesso", "conta", "login", "entrar"],
    ["recuperacao", "desbloque"],
  ],
  [
    ["esquec*", "perdi", "perdeu", "lembro", "trocar", "mudar"],
    ["senha", "password"],
    ["redefin", "reset", "senha"],
  ],
  [
    ["vazad*", "vazou", "roubad*", "expost*", "comprometid*"],
    ["token", "credencial*", "chave", "segredo"],
    ["revogacao", "rotacao", "invalidacao"],
  ],
  [
    ["fora", "caiu", "queda", "indisponivel", "parou"],
    ["servico", "sistema", "producao", "site", "servidor", "api"],
    ["incident", "indisponib", "interrup"],
  ],
  [
    ["demor*", "lentidao*", "lento", "lenta", "devagar"],
    ["servico", "sistema", "site", "servidor", "api", "resposta"],
    ["latencia", "lentidao", "desempenho"],
  ],
  [
    ["desfazer", "voltar", "reverter"],
    ["deploy", "versao", "publicacao", "release"],
    ["rollback", "reversao", "reverter"],
  ],
  [
    ["perdi", "perdeu", "apaguei", "apagado*", "deletad*", "restaur*"],
    ["dados", "arquivo", "banco", "documento"],
    ["backup", "restauracao"],
  ],
  [
    ["sem", "perdi", "caiu"],
    ["internet", "rede", "wifi"],
    ["offline", "desconect", "modo aviao", "conexao perdida"],
  ],
  [
    ["pagar", "pagamento", "processar"],
    ["funcionario*", "pessoal", "colaborador*", "salario*"],
    ["folha", "salario", "contracheque"],
  ],
  [
    ["devolv*", "volta", "ressarci*"],
    ["dinheiro", "valor", "gasto"],
    ["reembols", "estorno", "ressarc"],
  ],
  [
    ["anex*", "justific*", "comprov*"],
    ["transporte", "viagem", "corrida", "taxi"],
    ["recibo", "comprovante"],
  ],
  [
    ["chamar", "incluir", "adicionar", "trazer"],
    ["extern*", "fora", "convidad*"],
    ["convit", "convidar"],
  ],
  [
    ["saiu", "chega*", "localizar", "acompan*", "rastre*", "anda"],
    ["pedido", "encomenda", "compra", "pacote"],
    ["rastream", "encomenda", "transportadora"],
  ],
  [
    ["desist*", "cancelar", "anular"],
    ["pedido", "compra", "produto", "envio"],
    ["cancelamento", "cancelar"],
  ],
  [
    ["analis*", "revis*", "assina*", "aprov*"],
    ["clausula*", "acordo", "contrato"],
    ["contrato", "juridico", "clausula"],
  ],
  [
    ["acabou", "trocar", "falta", "repor"],
    ["tinta", "toner", "cartucho"],
    ["impressora", "cartucho", "toner"],
  ],
  [
    ["marcar", "agendar", "reservar"],
    ["encontro", "reuniao", "horario"],
    ["agendamento", "calendario", "reserva"],
  ],
  [
    ["recusad*", "negad*", "rejeitad*"],
    ["pagamento", "cartao", "transacao"],
    ["recusa", "negado", "antifraude"],
  ],
  [
    ["vence", "vencimento", "expira", "pagar", "renovar"],
    ["hospedagem", "servidor", "dominio"],
    ["hospedagem", "dominio"],
  ],
] as const;

const conceptQuery = (words: string[]) => {
  const matches = (clues: readonly string[]) =>
    clues.some((clue) =>
      words.some((word) => (clue.endsWith("*") ? word.startsWith(clue.slice(0, -1)) : word === clue)),
    );
  const found = concepts.filter(([action, subject]) => matches(action) && matches(subject));
  if (found.length > 1) return "";
  return found[0]?.[2].map(prefix).join(" OR ");
};

export const contextFallbacks = (query: string, semantic = semanticQuery(query)): string[] => {
  const tokens = words(query);
  if (tokens.length < 2) return [];
  const partial = prefixes(tokens).join(" OR ");
  if (tokens.length > LONGEST_QUESTION) {
    const useful = new Set(prefixes(tokens.filter((word) => !functionWords.has(foldText(word)))));
    if (useful.size) return [[...useful].join(" OR ")];
  }
  if (tokens.length > 16) return [partial];
  const folded = tokens.map(foldText);
  const useful = folded.filter((word) => !functionWords.has(word)).map((word) => corrections.get(word) ?? word);
  if (!useful.length || !useful.every((word) => /^[a-z]+$/.test(word))) return [partial];
  const concept = conceptQuery(useful);
  const expansion = concept === undefined && semantic?.expansion.map(prefix).join(" OR ");
  if (!concept && !expansion && useful.length === tokens.length && useful.every((word, i) => word === folded[i]))
    return [partial];
  const terms = new Set<string>();
  const partialTerms = new Set<string>();
  for (const word of useful) {
    const root = stem(word);
    const alternatives = vocabulary.get(root);
    terms.add(alternatives ?? prefix(root));
    partialTerms.add(alternatives ?? prefix(/[aei]r$/.test(word) ? word : root));
  }
  if (concept) return [`(${[...terms].join(" AND ")}) OR (${concept})`, [...partialTerms].join(" OR ")];
  if (expansion) return [[...terms].join(" AND "), expansion, [...partialTerms].join(" OR ")];
  if (terms.size === 1) return [...terms];
  return [[...terms].join(" AND "), [...partialTerms].join(" OR ")];
};

export const ftsSlugMatch = (slug: string) => `slug : "${slug}"`;
