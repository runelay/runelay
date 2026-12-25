import { translate } from "@/lib/i18n";
import { revealHidden } from "@/lib/visible-text";

export const personLabel = (name: string | null, email: string | null = null) =>
  revealHidden(name || email || translate("approvals.unknownPerson"));

const ARGS_PREVIEW_MAX = 120;

export const argsPreview = (args: unknown) => {
  const text = revealHidden(JSON.stringify(args) ?? "");
  return text.length > ARGS_PREVIEW_MAX ? `${text.slice(0, ARGS_PREVIEW_MAX)}…` : text;
};
