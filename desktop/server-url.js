export const MAX_URL_LENGTH = 2048;
export const OAUTH_HANDOFF_PATH = "/v1/oauth/desktop/";

export const URL_ERRORS = {
  invalidUrl: "Endereço inválido. Use algo como https://runelay.exemplo.com.",
  insecureUrl: "Use https. Endereço http só vale para localhost, 127.0.0.1 ou .ts.net.",
};

const PLAIN_HTTP_HOSTS = new Set(["localhost", "127.0.0.1"]);

export const parseServerUrl = (raw) => {
  let parsed;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { error: URL_ERRORS.invalidUrl };
  }
  if (parsed.username || parsed.password) return { error: URL_ERRORS.invalidUrl };
  const plainAllowed = PLAIN_HTTP_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith(".ts.net");
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && plainAllowed)) return { error: URL_ERRORS.insecureUrl };
  return { url: `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}` };
};

export const readConnectLink = (link, protocol) => {
  let parsed;
  try {
    parsed = new URL(link);
  } catch {
    return null;
  }
  if (parsed.protocol !== `${protocol}:` || parsed.hostname !== "connect") return null;
  const raw = parsed.searchParams.get("url");
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  const result = parseServerUrl(raw);
  return result.url?.startsWith("https://") ? result.url : null;
};

const readLink = (link, protocol, action) => {
  let parsed;
  try {
    parsed = new URL(link);
  } catch {
    return null;
  }
  return parsed.protocol === `${protocol}:` && parsed.hostname === action ? parsed : null;
};

export const isOpenLink = (link, protocol) => Boolean(readLink(link, protocol, "open"));

export const isOAuthHandoff = (url, origin) => {
  if (!origin) return false;
  try {
    const parsed = new URL(url);
    return parsed.origin === origin && parsed.pathname.startsWith(OAUTH_HANDOFF_PATH);
  } catch {
    return false;
  }
};
