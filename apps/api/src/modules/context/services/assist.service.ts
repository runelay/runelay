import { type AssistHit, type AssistInput, type AssistResponse, ok, type Result } from "@runelay/shared";
import {
  type AssistScope,
  findCandidates,
  findLinkedItems,
  findReplacements,
} from "@/modules/context/repositories/assist.repository";
import type { AssistCandidate, Qualifications, ScoredCandidate } from "@/modules/context/types/assist.types";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { reading } from "@/modules/knowledge/utils/result";
import { loadAgentFolders } from "@/modules/memory-folders/services/agent-folder.service";
import { resolveMemoryFolder } from "@/modules/memory-folders/services/memory-folder.service";
import { foldText } from "@/shared/utils/fold-text";
import { contextFallbacks, words } from "@/shared/utils/fts-query";
import { intentTerms } from "@/shared/utils/intent-terms";
import { semanticQuery, similarityTo } from "@/shared/utils/semantic-search";

const EXACT_SLUG_SCORE = 2_000;
const EXACT_NAME_SCORE = 1_000;
const SEMANTIC_FLOOR = 0.77;
const RELEVANT_SHARE = 0.48;
const EXPANDED_WORDS = 16;
const MATCHED_TOKENS = 540;
const DESCRIPTION_CHARS = 300;
const SNIPPET_CHARS = 1_000;

const IN_PERSON = /\b(?:em maos|in person|fisic[oa]s?|presencial|physical|onsite)\b/;
const ONLINE = /\b(?:digital|digitais|online|virtual|remote|remot[oa])\b/;
const DAY = /\b(?:diurno|diurnas?|daytime|daylight)\b/;
const NIGHT = /\b(?:noturno|noturnas?|noite|night|nighttime)\b/;
const UNANSWERED = new Set(["", "sem resposta", "a definir", "no answer", "unanswered", "tbd"]);

const plain = (text: string) => foldText(text.replaceAll("**", ""));

const qualificationsOf = (text: string): Qualifications => {
  const folded = plain(text);
  return {
    format: Number(IN_PERSON.test(folded)) - Number(ONLINE.test(folded)),
    shift: Number(DAY.test(folded)) - Number(NIGHT.test(folded)),
  };
};

const differs = (first: Qualifications, second: Qualifications) =>
  first.format * second.format < 0 || first.shift * second.shift < 0;

const isUnanswered = (snippet: string) => {
  const text = plain(snippet);
  const question = text.lastIndexOf("?");
  return question >= 0 && UNANSWERED.has(text.slice(question + 1).replace(/^[\s.]+|[\s.]+$/g, ""));
};

const countMatches = (terms: string[][], text: string) => {
  const tokens = words(foldText(text)).slice(0, MATCHED_TOKENS);
  return terms.filter((group) => group.some((term) => tokens.some((token) => token.startsWith(term)))).length;
};

const clip = (text: string, max: number) =>
  text.length <= max ? text : text.slice(0, Math.max(0, max)).replace(/[\uD800-\uDBFF]$/, "");

const scopeOf = ({ organizationId, viewerId }: KnowledgeCaller, input: AssistInput): Result<AssistScope> => {
  const name = input.project ?? input.folder;
  if (name) {
    const folder = resolveMemoryFolder(organizationId, name, viewerId);
    return folder.error ? folder : ok({ folder: folder.data, project: Boolean(input.project), others: null });
  }
  if (!input.agent) return ok({ folder: null, project: false, others: null });
  const agent = loadAgentFolders(organizationId, input.agent);
  return agent.error ? agent : ok({ folder: null, project: false, others: agent.data.others });
};

const expressionOf = (intent: string, terms: string[][], semantic: ReturnType<typeof semanticQuery>) => {
  if (terms.length === 0) return "";
  const variants = terms.flat().map((term) => `"${term}"*`);
  const fallbacks = words(intent).length <= EXPANDED_WORDS ? contextFallbacks(intent, semantic) : [];
  const expanded = fallbacks.at(-2);
  return [...variants, ...(expanded ? [`(${expanded})`] : [])].join(" OR ");
};

const inheritedWeights = (
  caller: KnowledgeCaller,
  intent: string,
  terms: string[][],
  expression: string,
  scope: AssistScope,
) => {
  const weights = new Map<string, number>();
  for (const { current, slug, name, excerpt } of findReplacements(caller, expression, scope)) {
    const exact = foldText(slug) === foldText(intent) || foldText(name) === foldText(intent);
    const coverage = countMatches(terms, `${slug} ${name} ${excerpt}`);
    if (!exact && coverage < 2 && !(terms.length === 1 && coverage === 1)) continue;
    weights.set(current, Math.max(weights.get(current) ?? 0, exact ? Math.max(terms.length, 3) : coverage));
  }
  return weights;
};

const disagrees = (first: ScoredCandidate, other: ScoredCandidate) => {
  if (first.hit.kind !== other.hit.kind) return false;
  if (foldText(first.hit.name) === foldText(other.hit.name)) return true;
  if (first.exceptionFor === other.id || other.exceptionFor === first.id) return true;
  if (first.exceptionFor !== null && first.exceptionFor === other.exceptionFor) return true;
  if (first.hit.folderId !== other.hit.folderId) return false;
  const opposite = first.topic !== null && first.topic === other.topic && first.signal !== other.signal;
  return opposite || differs(first.qualifications, other.qualifications);
};

const excerptsOf = (ordered: ScoredCandidate[], ambiguous: boolean, { limit, maxChars }: AssistInput) => {
  const threshold = (ordered[0]?.score ?? 0) * RELEVANT_SHARE;
  const items: AssistHit[] = [];
  let remaining = maxChars;
  for (const { score, hit, id, revision, reason, confirmedAt } of ordered.slice(0, limit)) {
    const needed = ambiguous && items.length === 1;
    if ((score < threshold && !needed) || remaining <= 0) break;
    const budget = ambiguous && items.length === 0 && limit > 1 ? Math.floor(remaining / 2) : remaining;
    const description = clip(hit.description, Math.min(budget, DESCRIPTION_CHARS));
    const snippet = clip(hit.snippet, Math.min(budget - description.length, SNIPPET_CHARS));
    remaining -= description.length + snippet.length;
    items.push({ ...hit, description, snippet, id, revision, reason, confirmedAt });
  }
  return { items, excerptChars: maxChars - remaining };
};

export const assist = (caller: KnowledgeCaller, input: AssistInput): Result<AssistResponse> =>
  reading(() => {
    const scope = scopeOf(caller, input);
    if (scope.error) return scope;
    const { intent } = input;
    const terms = intentTerms(intent);
    const semantic = semanticQuery(intent);
    const expression = expressionOf(intent, terms, semantic);
    const normalized = foldText(intent);
    const requested = qualificationsOf(intent);
    const links = findLinkedItems(caller, input, scope.data);
    const inherited = inheritedWeights(caller, intent, terms, expression, scope.data);
    const extra = [...links, ...[...inherited.keys()].map((slug) => ({ kind: "memory" as const, slug }))];

    const scored = (candidate: AssistCandidate, position: number): ScoredCandidate | null => {
      const { hit } = candidate;
      const exactSlug = foldText(hit.slug) === normalized;
      const exact = exactSlug || foldText(hit.name) === normalized;
      const title = `${hit.name} ${hit.slug}`;
      const evidence = `${title} ${hit.description} ${hit.snippet}`;
      const qualifications = qualificationsOf(evidence);
      if (!exact && (isUnanswered(hit.snippet) || differs(requested, qualifications))) return null;
      const linked = links.some(({ kind, slug }) => kind === hit.kind && slug === hit.slug);
      const weight = hit.kind === "memory" ? (inherited.get(hit.slug) ?? 0) : 0;
      const titleHits = countMatches(terms, title);
      const coverage = Math.max(countMatches(terms, evidence), weight);
      const similarity = semantic ? Math.max(0, similarityTo(hit, semantic.vector)) : 0;
      const strong =
        weight > 0 ||
        coverage >= 2 ||
        (terms.length === 1 && coverage === 1) ||
        (coverage === 1 && titleHits === 1 && terms.length <= 3);
      const related = linked && coverage > 0 && terms.length <= 3;
      if (!exact && !strong && !related && similarity < SEMANTIC_FLOOR) return null;
      const relevance =
        4 * coverage +
        1.7 * titleHits +
        3 * similarity +
        3 / (position + 1) +
        (linked ? 5 : 0) +
        (weight > 0 ? 4 : 0) +
        (candidate.confirmedAt ? 0.5 : 0);
      return {
        ...candidate,
        qualifications,
        score: exactSlug ? EXACT_SLUG_SCORE : exact ? EXACT_NAME_SCORE : relevance,
        reason: exact ? "exact" : linked ? "source" : !strong ? "semantic" : titleHits > 0 ? "title" : "terms",
      };
    };

    const byId = new Map<string, ScoredCandidate>();
    for (const [position, candidate] of findCandidates(caller, intent, expression, extra, scope.data).entries()) {
      const result = byId.has(candidate.id) ? null : scored(candidate, position);
      if (result) byId.set(candidate.id, result);
    }
    const ordered = [...byId.values()].sort(
      (a, b) => b.score - a.score || a.hit.kind.localeCompare(b.hit.kind) || a.hit.slug.localeCompare(b.hit.slug),
    );
    const [first] = ordered;
    const rival =
      first && first.score < EXACT_SLUG_SCORE
        ? ordered.findIndex((other, index) => index > 0 && disagrees(first, other))
        : -1;
    if (rival > 1) ordered.splice(1, 0, ...ordered.splice(rival, 1));
    const { items, excerptChars } = excerptsOf(ordered, rival > 0, input);
    return ok({
      status: items.length === 0 ? "no_match" : rival > 0 ? "ambiguous" : "matched",
      items,
      excerptChars,
    });
  });
