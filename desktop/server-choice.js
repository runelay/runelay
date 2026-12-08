import { MAX_URL_LENGTH } from "./server-url.js";

export const CHOOSER_MODES = Object.freeze({
  setup: Object.freeze({ local: true, servers: false, cancel: false }),
  add: Object.freeze({ local: false, servers: false, cancel: true }),
  switch: Object.freeze({ local: false, servers: true, cancel: true }),
});

export const CHOOSER_FOCUS = Object.freeze(["cloud", "remote"]);

export const RECONNECT_DELAYS_MS = Object.freeze([1_000, 2_000, 4_000, 8_000]);

export const chooserOptions = (mode) => CHOOSER_MODES[mode] ?? CHOOSER_MODES.setup;

export const chooserFocus = (focus) => (CHOOSER_FOCUS.includes(focus) ? focus : null);

export const reconnectDelay = (attempt) => RECONNECT_DELAYS_MS[attempt] ?? null;

export const listedServers = (servers, active) =>
  servers
    .filter((entry) => entry.id !== active)
    .map(({ id, name, kind, url }) => ({ id, name, kind, host: kind === "remote" ? new URL(url).host : null }));

const isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const onlyKeys = (input, allowed) => Object.keys(input).every((key) => allowed.includes(key));

export const planChoice = (input, { mode, servers, parse, errors }) => {
  const options = chooserOptions(mode);
  if (!isRecord(input)) return { error: errors.invalidRequest };
  if (input.mode === "server") {
    if (!options.servers || !onlyKeys(input, ["mode", "id"]) || typeof input.id !== "string") return { error: errors.invalidRequest };
    const target = servers.find((entry) => entry.id === input.id);
    return target ? { kind: "switch", id: target.id } : { error: errors.notFound };
  }
  if (input.mode !== "remote" || !onlyKeys(input, ["mode", "url"])) return { error: errors.invalidRequest };
  if (typeof input.url !== "string" || input.url.length === 0 || input.url.length > MAX_URL_LENGTH) return { error: errors.invalidRequest };
  const parsed = parse(input.url);
  if (parsed.error) return { error: parsed.error };
  const existing = servers.find((entry) => entry.url === parsed.url);
  return existing ? { kind: "switch", id: existing.id } : { kind: "add", url: parsed.url };
};
