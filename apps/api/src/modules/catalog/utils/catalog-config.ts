import { fail, ok, type Result, type SourceConfig } from "@runelay/shared";
import type { CatalogInstallOptions, CatalogItem, CatalogKey } from "@/modules/catalog/types/catalog.types";
import { fillBaseUrl, fillTemplate } from "@/modules/catalog/utils/catalog-template";

type Values = Record<string, string>;

const CONTROL = /\p{Cc}/u;

const HEADER_VALUE = /^[\x20-\x7e\xa0-\xff]*$/;

const typedValues = (item: CatalogItem, { token, fields = {} }: CatalogInstallOptions): Result<Values> => {
  if (token === undefined) return ok(fields);
  const secrets = item.fields.filter(({ secret }) => secret);
  const target = secrets.find(({ name }) => name === "token") ?? (secrets.length === 1 ? secrets[0] : undefined);
  return target
    ? ok({ [target.name]: token, ...fields })
    : fail("INVALID_INPUT", "Este conector não aceita um token único. Envie os campos dele em fields.");
};

export const readFields = (item: CatalogItem, options: CatalogInstallOptions): Result<Values> => {
  const typed = typedValues(item, options);
  if (typed.error) return typed;
  if (Object.keys(typed.data).some((name) => !item.fields.some((field) => field.name === name)))
    return fail("INVALID_INPUT", "Há um campo que este conector não tem.");
  if (item.auth === "oauth" && Object.keys(typed.data).length === 0) return ok({});
  const values: Values = {};
  for (const { name, label, choices, default: initial } of item.fields) {
    const title = label?.["pt-BR"] ?? name;
    const value = typed.data[name]?.trim() || initial;
    if (!value) return fail("INVALID_INPUT", `Preencha o campo "${title}".`);
    if (CONTROL.test(value)) return fail("INVALID_INPUT", `O campo "${title}" tem caracteres inválidos.`);
    if (choices.length > 0 && !choices.includes(value))
      return fail("INVALID_INPUT", `O campo "${title}" só aceita: ${choices.join(", ")}.`);
    values[name] = value;
  }
  return ok(values);
};

const keyHeader = (key: CatalogKey | null, values: Values): Values => {
  if (key?.type === "header") return { [key.name]: `${key.prefix}${values[key.field] ?? ""}` };
  if (key?.type !== "basic") return {};
  const part = (field: string | null) => (field ? (values[field] ?? "") : "");
  const credentials = `${part(key.usernameField)}:${part(key.passwordField)}`;
  return { Authorization: `Basic ${Buffer.from(credentials, "utf8").toString("base64")}` };
};

const mergeHeaders = (keyed: Values, templates: Values): Values => {
  const taken = new Set(Object.keys(templates).map((name) => name.toLowerCase()));
  return {
    ...Object.fromEntries(Object.entries(keyed).filter(([name]) => !taken.has(name.toLowerCase()))),
    ...templates,
  };
};

const fillMap = (map: Values, values: Values) =>
  Object.fromEntries(Object.entries(map).map(([name, template]) => [name, fillTemplate(template, values)]));

export const buildConfig = (
  { url, target }: CatalogItem,
  values: Values,
  { services, address }: Pick<CatalogInstallOptions, "services" | "address">,
): Result<SourceConfig> => {
  if (target.kind === "google") return ok({ kind: "google", services: [...new Set(services ?? [target.service])] });
  const keyed = Object.keys(values).length > 0 ? keyHeader(target.key, values) : {};
  const headers = target.kind === "openapi" ? mergeHeaders(keyed, fillMap(target.headers, values)) : keyed;
  if (Object.values(headers).some((value) => !HEADER_VALUE.test(value)))
    return fail("INVALID_INPUT", "A chave tem caracteres que não podem ir em um cabeçalho.");
  if (target.kind === "mcp") return ok({ kind: "mcp", url, headers });
  const baseUrl = target.baseUrl ? fillBaseUrl(target.baseUrl, values) : ok(address ?? null);
  if (baseUrl.error) return baseUrl;
  const query = {
    ...(target.key?.type === "query" ? { [target.key.name]: values[target.key.field] ?? "" } : {}),
    ...fillMap(target.query, values),
  };
  return ok({ kind: "openapi", spec: url, baseUrl: baseUrl.data, headers, query });
};
