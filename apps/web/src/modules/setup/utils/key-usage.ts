import type { ApiKeyView } from "@runelay/shared";
import type { Translator } from "@/lib/i18n/translate";
import type { KeyUsage } from "@/modules/setup/types/setup.types";

const usedAt = ({ lastRequest }: KeyUsage) => (lastRequest ? Date.parse(lastRequest) : 0);

export const keyUsage = (keys: ApiKeyView[] | undefined): KeyUsage[] =>
  (keys ?? [])
    .map(({ id, name, start, lastRequest }) => ({ id, name: name?.trim() || start || id, lastRequest }))
    .sort((left, right) => usedAt(right) - usedAt(left) || left.name.localeCompare(right.name));

export const usedKeyNames = (keys: ApiKeyView[] | undefined) => [
  ...new Set(
    keyUsage(keys)
      .filter(({ lastRequest }) => lastRequest !== null)
      .map(({ name }) => name),
  ),
];

export const usageSummary = (t: Translator, usage: KeyUsage[]) => {
  const used = usage.filter(({ lastRequest }) => lastRequest !== null).length;
  const unused = usage.length - used;
  return [
    used > 0 && t.plural("setup.steps.agents.used", used),
    unused > 0 && t.plural("setup.steps.agents.unused", unused),
  ]
    .filter(Boolean)
    .join(" ");
};
