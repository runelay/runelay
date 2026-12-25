import type { SecretType, SharePayload } from "@runelay/shared";

const PLAIN_FIELDS: Partial<Record<SecretType, readonly string[]>> = {
  login: ["username"],
  database: ["host", "port", "database", "username"],
  card: ["cardholder"],
};

export const WHOLE_SECRET = "";

export const sharedFields = (payload: SharePayload<"secret">) =>
  "fields" in payload ? payload.fields : [{ name: WHOLE_SECRET, value: payload.value }];

export const isPlainField = (type: SecretType, name: string) => PLAIN_FIELDS[type]?.includes(name) ?? false;
