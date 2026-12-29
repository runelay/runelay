import type { SecretType } from "@runelay/shared";

const SITE_FIELD = "url";
const PUBLIC_HOST = /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/;
const PRIVATE_HOST = /\.(?:local|localhost|internal|lan|home|corp|test|arpa)$/;
const ICON_SIZE = 128;

export const isSiteField = (type: SecretType, name?: string) => type === "login" && name === SITE_FIELD;

export const siteOf = (type: SecretType, fields: { name: string; value: string }[] = []) =>
  fields.find(({ name }) => isSiteField(type, name))?.value || null;

const parseSite = (site: string | null | undefined) => {
  const text = site?.trim();
  const url = text ? URL.parse(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`) : null;
  return url && ["http:", "https:"].includes(url.protocol) ? url : null;
};

export const siteLink = (site: string | null | undefined) => parseSite(site)?.href ?? null;

export const siteIcon = (site: string | null) => {
  const host = parseSite(site)?.hostname;
  if (!host || !PUBLIC_HOST.test(host) || PRIVATE_HOST.test(host)) return null;
  return `https://www.google.com/s2/favicons?domain=${host}&sz=${ICON_SIZE}`;
};
