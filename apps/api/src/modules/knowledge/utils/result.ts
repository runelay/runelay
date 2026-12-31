import { attemptSync, fail, type Result } from "@runelay/shared";
import { ITEM_MISSING_MESSAGE } from "@/modules/knowledge/constants/knowledge.constants";

export const reading = <T>(run: () => Result<T>): Result<T> => {
  const done = attemptSync(run, "STORAGE_FAILED");
  return done.error ? done : done.data;
};

export const missing = () => fail("NOT_FOUND", ITEM_MISSING_MESSAGE);
