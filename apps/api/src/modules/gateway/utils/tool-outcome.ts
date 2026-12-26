import type { ErrorCode } from "@runelay/shared";
import { TOOL_REFUSAL_CODES } from "@/modules/gateway/constants/gateway.constants";
import type { ToolOutcome, ToolTally } from "@/modules/gateway/types/gateway.types";

export const createToolTally = (): ToolTally => ({ succeeded: 0, errors: new Map() });

export const countToolResult = (tally: ToolTally, code: ErrorCode | null) => {
  if (code === null) {
    tally.succeeded += 1;
    return;
  }
  tally.errors.set(code, (tally.errors.get(code) ?? 0) + 1);
};

export const reportedToolOutcome = ({ succeeded, errors }: ToolTally, strict: boolean): ToolOutcome | undefined => {
  const reported = [...errors].filter(([code]) => strict || TOOL_REFUSAL_CODES.has(code));
  if (reported.length === 0) return undefined;
  return { succeeded, errors: Object.fromEntries(reported) };
};
