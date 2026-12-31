import { foldText } from "./fold-text";
import { aliases, corrections, functionWords, stem, words } from "./fts-query";

const MAX_TERMS = 16;

const GROUPS = [
  "memory memories memoria contexto context",
  "preco orcamento proposta oferta cotacao quote pricing price proposal",
  "ampliar aumentar reduzir aproximar zoom magnify",
  "grafo rede graph network",
  "pasta diretorio folder directory",
  "registrar registro salvar guardar save record",
  "cobranca pagamento billing payment",
  "publicar publicacao release deploy publish deployment",
  "app aplicativo application",
  "credential key chave credencial",
  "voltar retornar devolvo devolve devolver devolucao retorno return",
  "encerramento prazo deadline vencimento vence",
  "atraso atrasou atrasado delay delayed",
  "transporte onibus metro transit transport",
  "ingresso bilhete admission",
  "presencial fisica fisico physical presencialmente",
  "digital online remoto virtual remote",
  "reimpressao reemitir reimprimir reimprimo reprint",
  "unir juntar consolidar consolidacao merge mesclar agrupar",
  "quantidade numero count total",
  "configuracao configurar configuration settings setup",
  "agenda calendario calendar schedule",
  "painel dashboard panel",
  "gerente gestor manager",
  "autorizacao autorizar aprovacao aprovar approve approval permission",
  "entrega entregar delivery deliver",
  "repetido repetida duplicado duplicada duplicate duplic deduplicar deduplicate",
  "anotacao nota note memoria memory",
  "planilha csv spreadsheet",
  "procedimento processo process procedure",
  "vinculo vincular vincul associar relacionar link attach",
  "connector conector integration integracao conexao conectar",
  "agent agente assistente",
  "separar isolamento isolar restricao escopo scope isolate",
  "duplicado duplicada duplic deduplicar duplicate deduplicate consolidar consolidacao",
  "corrigir corrigido correcao fix repair",
  "launch lancamento lancar",
  "limit limite capacidade capacity",
  "reembolso refund estorno",
  "review revisar revisao",
  "governanca governance",
  "recovery recuperar recuperacao",
  "issue chamado ticket",
  "role cargo papel",
  "restore restaurar restauracao",
  "approve approval aprovar aprovacao",
  "rotacao rotacionar rotate rotation",
].map((group) => group.split(" "));

const FILLERS = new Set(
  "what is are a can i how do does in an the to and for of my where we should with was from which our this that on by ainda ficou cada sobre gente mais foi usar precisa precisamos nosso nossa devo ser ou ate aceita aceitam serve precisaria queria queremos gostaria agora hoje tenho tem quero faco vou".split(
    " ",
  ),
);

const alternatives = new Map<string, Set<string>>();
for (const group of [...GROUPS, ...aliases]) {
  const roots = group.map(stem);
  for (const root of roots) {
    const known = alternatives.get(root) ?? new Set();
    for (const other of roots) known.add(other);
    alternatives.set(root, known);
  }
}

export const intentTerms = (text: string): string[][] => {
  const terms = new Map<string, string[]>();
  for (const word of words(text).map(foldText)) {
    if (functionWords.has(word) || FILLERS.has(word)) continue;
    const root = stem(corrections.get(word) ?? word);
    const group = [...(alternatives.get(root) ?? [root])];
    terms.set([...group].sort().join(" "), group);
    if (terms.size === MAX_TERMS) break;
  }
  return [...terms.values()];
};
