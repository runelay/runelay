import { translate } from "@/lib/i18n";
import { AUTH_ERROR_KEYS } from "@/modules/auth/constants/auth-errors.constants";
import { authMessages } from "@/modules/auth/i18n.pt-BR";

type ServerErrorName = keyof (typeof authMessages)["serverErrors"];

export const translateAuthError = (message: string | undefined, code?: string) => {
  const known = code ? AUTH_ERROR_KEYS[code] : undefined;
  if (known) return translate(known);
  if (!message) return translate("auth.fallbackError");
  const entry = Object.entries(authMessages.serverErrors).find(([, text]) => text === message);
  return entry ? translate(`auth.serverErrors.${entry[0] as ServerErrorName}`) : message;
};
