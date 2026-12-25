const NAME_MAX = 64;

export const typedSecretName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/([-_])[-_]+/g, "$1")
    .replace(/^[-_]+/, "")
    .slice(0, NAME_MAX);

export const finalSecretName = (value: string) => typedSecretName(value).replace(/[-_]+$/, "");
