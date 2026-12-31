import type { ContextHitView } from "@runelay/shared";
import model from "../../../semantic/vectors.json";
import { foldText } from "./fold-text";

const vocabulary = new Map<string, number[]>(Object.entries(model.terms));
const topics = Object.entries(model.topics);
const dimensions = 64;
export const semanticWindow = 64;

const embed = (tokens: string[], minimum: number) => {
  const terms = new Set(tokens.map(foldText).filter((word) => vocabulary.has(word)));
  if (terms.size < minimum) return null;
  const vector = Array<number>(dimensions).fill(0);
  for (const term of terms) {
    vocabulary.get(term)?.forEach((value, i) => {
      vector[i] = (vector[i] ?? 0) + value;
    });
  }
  return vector;
};

const cosine = (left: number[], right: number[]) => {
  let product = 0;
  let a = 0;
  let b = 0;
  for (let i = 0; i < dimensions; i++) {
    const x = left[i] ?? 0;
    const y = right[i] ?? 0;
    product += x * y;
    a += x * x;
    b += y * y;
  }
  return product / Math.sqrt(a * b || 1);
};

export const semanticQuery = (text: string) => {
  const tokens = text.match(/[\p{L}\p{N}_]+/gu) ?? [];
  if (tokens.length < 2 || tokens.length > 16 || tokens.some((token) => !/^[a-z]+$/.test(foldText(token)))) return null;
  const vector = embed(tokens, 2);
  if (!vector) return null;
  let best = 0;
  let second = 0;
  let topic = "";
  for (const [label, center] of topics) {
    const score = cosine(vector, center);
    if (score > best) {
      second = best;
      best = score;
      topic = label;
    } else second = Math.max(second, score);
  }
  if (best < 0.7) return null;
  return { vector, expansion: best >= 0.8 && best - second >= 0.1 ? topic.split(" ") : [] };
};

export const similarityTo = ({ name, description, snippet }: ContextHitView, vector: number[]) => {
  const text = [name, description, snippet].join(" ").slice(0, 1024);
  const candidate = embed(text.match(/[\p{L}\p{N}_]+/gu) ?? [], 1);
  return candidate ? cosine(vector, candidate) : 0;
};

export const rerank = (hits: ContextHitView[], vector: number[], perKind: number, limit: number) => {
  const groups = new Map<string, { hit: ContextHitView; score: number }[]>();
  for (const hit of hits) {
    const group = groups.get(hit.kind) ?? [];
    const score = similarityTo(hit, vector) + 0.06 / (1 + group.length);
    group.push({ hit, score });
    groups.set(hit.kind, group);
  }
  for (const group of groups.values()) group.sort((a, b) => b.score - a.score);
  const ranked: ContextHitView[] = [];
  for (let i = 0; i < perKind && ranked.length < hits.length; i++) {
    for (const group of groups.values()) {
      const item = group[i];
      if (item) ranked.push(item.hit);
      if (ranked.length === limit) return ranked;
    }
  }
  return ranked;
};
