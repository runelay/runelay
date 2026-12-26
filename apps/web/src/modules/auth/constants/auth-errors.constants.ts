import type { MessageKey } from "@/lib/i18n";

export const AUTH_ERROR_KEYS: Readonly<Record<string, MessageKey>> = {
  INVALID_EMAIL_OR_PASSWORD: "auth.serverErrors.wrongCredentials",
  USER_ALREADY_EXISTS: "auth.serverErrors.emailTaken",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "auth.serverErrors.emailTaken",
  INVALID_EMAIL: "auth.serverErrors.invalidEmail",
  PASSWORD_TOO_SHORT: "auth.fields.passwordHint",
  SETUP_TOKEN_REQUIRED: "auth.serverErrors.setupTokenRequired",
  PASSWORD_TOO_LONG: "auth.serverErrors.passwordTooLong",
};
