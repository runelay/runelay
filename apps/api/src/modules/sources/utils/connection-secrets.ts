import type { Source } from "@/modules/sources/types/source.types";

const AUTH_PREFIX = /^\S+\s+/;

const configSecrets = ({ config }: Source) => {
  if (config.kind === "google") return [];
  if (config.kind === "stdio") return Object.values(config.env);
  const values = [...Object.values(config.headers), ...(config.kind === "openapi" ? Object.values(config.query) : [])];
  return values.flatMap((value) => [value, value.replace(AUTH_PREFIX, "")]);
};

export const connectionSecrets = (source: Source): string[] => {
  const { tokens, client, customClient, verifier } = source.oauth;
  return [
    ...configSecrets(source),
    tokens?.access_token,
    tokens?.refresh_token,
    tokens?.id_token,
    client?.client_secret,
    customClient?.clientSecret,
    verifier,
  ].filter((value) => value !== undefined);
};
