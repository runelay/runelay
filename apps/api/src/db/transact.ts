import { type AppError, attemptSync, type Result } from "@runelay/shared";
import { db } from "@/db/connection";

class Refused extends Error {
  constructor(readonly reason: AppError) {
    super(reason.code);
  }
}

export const transact = <T>(run: () => Result<T>): Result<T> => {
  let refused: AppError | null = null;
  const done = attemptSync(
    db.transaction(() => {
      const result = run();
      if (!result.error) return result;
      refused = result.error;
      throw new Refused(result.error);
    }),
    "STORAGE_FAILED",
  );
  if (refused) return { data: null, error: refused };
  return done.error ? done : done.data;
};
