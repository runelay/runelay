import { useSyncExternalStore } from "react";
import { readStorage, writeStorage } from "@/lib/storage";
import { SETUP_STEPS } from "@/modules/setup/constants/setup.constants";
import type { SetupStepId } from "@/modules/setup/types/setup.types";

type SetupMark = SetupStepId | "completed" | "finished" | "imported" | "import" | "skills" | "memories";
const listeners = new Set<() => void>();
const cache = new Map<string, SetupMark[]>();

export const setupScope = (organizationId: string, userId: string) => `${organizationId}:${userId}`;

const storageKey = (scope: string) => `runelay-setup:${scope}`;

const parse = (raw: string | null): SetupMark[] => {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter(
          (id): id is SetupMark =>
            ["completed", "finished", "imported", "import", "skills", "memories"].includes(id) ||
            SETUP_STEPS.some((step) => step.id === id),
        )
      : [];
  } catch {
    return [];
  }
};

export const readSetupMarks = (scope: string) => {
  const cached = cache.get(scope);
  if (cached) return cached;
  const marks = parse(readStorage(storageKey(scope)));
  cache.set(scope, marks);
  return marks;
};

export const addSetupMark = (scope: string, id: SetupMark, ...rest: SetupMark[]) => {
  const previous = readSetupMarks(scope);
  const next = [...new Set([...previous, id, ...rest])];
  if (next.length === previous.length) return;
  cache.set(scope, next);
  writeStorage(storageKey(scope), JSON.stringify(next));
  for (const listener of listeners) listener();
};

export const useSetupMarks = (scope: string) =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => readSetupMarks(scope),
  );
