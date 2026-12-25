import { fail, isPublicHttpsUrl, ok, type Result } from "@runelay/shared";

const PLACEHOLDER = /\{([^{}]*)\}/g;

const URL_VALUE = /^(?!\.+$)[A-Za-z0-9._-]+$/;

export const placeholdersOf = (template: string) => [...template.matchAll(PLACEHOLDER)].map(([, name]) => name ?? "");

export const fillTemplate = (template: string, values: Record<string, string>) =>
  template.replace(PLACEHOLDER, (_, name: string) => values[name] ?? "");

export const fillBaseUrl = (template: string, values: Record<string, string>): Result<string> => {
  const unsafe = placeholdersOf(template).find((name) => !URL_VALUE.test(values[name] ?? ""));
  if (unsafe !== undefined)
    return fail("INVALID_INPUT", `O campo "${unsafe}" entra no endereço e aceita só letras, números, ponto, - e _.`);
  const filled = fillTemplate(template, values);
  const host = fillTemplate(template.split("/")[2] ?? "", values).toLowerCase();
  return isPublicHttpsUrl(filled) && URL.parse(filled)?.host === host
    ? ok(filled)
    : fail("INVALID_INPUT", "O endereço preenchido não é um endereço https público.");
};
