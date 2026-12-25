import { UNSEAL_FAILED_MESSAGE } from "@/shared/constants/crypto.constants";

const HIDDEN_REASON = "detalhe omitido";

const ERROR_NAME = /^[A-Za-z]\w{0,60}$/;

const ERROR_CODE = /^[A-Z][A-Z0-9_]{1,40}$/;

const STACK_FRAME = /^\s+at [^"'`]+:\d+:\d+\)?$/;

const SAFE_REASONS = [
  new RegExp(`^${UNSEAL_FAILED_MESSAGE}$`),
  /^(UNIQUE|NOT NULL) constraint failed: \w+\.\w+(, \w+\.\w+)*$/,
  /^CHECK constraint failed: \w+( IN)?$/,
  /^FOREIGN KEY constraint failed$/,
  /^no such (table|column|index): \w+(\.\w+)?$/,
  /^(database is locked|database table is locked(: \w+)?|database or disk is full|disk I\/O error)$/,
  /^(attempt to write a readonly database|unable to open database file|database disk image is malformed)$/,
];

export const safeReason = (message: string) =>
  SAFE_REASONS.some((pattern) => pattern.test(message)) ? message : HIDDEN_REASON;

const nameOf = ({ name }: Error) => (ERROR_NAME.test(name) ? name : "Error");

const codeOf = (error: Error) =>
  "code" in error && typeof error.code === "string" && ERROR_CODE.test(error.code) ? ` ${error.code}` : "";

const framesOf = ({ stack = "", message }: Error) =>
  (message ? stack.replaceAll(message, "") : stack).split("\n").filter((line) => STACK_FRAME.test(line));

const summaryOf = (error: Error) =>
  [`${nameOf(error)}${codeOf(error)}: ${safeReason(error.message)}`, ...framesOf(error)].join("\n");

export const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) return `Erro sem detalhes (${typeof error})`;
  const { cause } = error;
  return cause instanceof Error ? `${summaryOf(error)}\nCausa: ${summaryOf(cause)}` : summaryOf(error);
};
