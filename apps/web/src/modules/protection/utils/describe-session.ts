export type SessionKind = "macApp" | "app" | "browser";

export interface SessionPlace {
  kind: SessionKind;
  browser: string | null;
  system: string | null;
}

const BROWSERS: [RegExp, string][] = [
  [/\bEdgA?\/|\bEdgiOS\//, "Edge"],
  [/\bOPR\/|\bOpera\b/, "Opera"],
  [/\bFirefox\/|\bFxiOS\//, "Firefox"],
  [/\bChrome\/|\bCriOS\//, "Chrome"],
  [/\bSafari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Macintosh|Mac OS X/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

const nameIn = (names: [RegExp, string][], userAgent: string) =>
  names.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;

export const describeSession = (userAgent: string | null): SessionPlace => {
  const text = userAgent ?? "";
  const system = nameIn(SYSTEMS, text);
  if (/\bElectron\//.test(text)) return { kind: system === "macOS" ? "macApp" : "app", browser: null, system };
  return { kind: "browser", browser: nameIn(BROWSERS, text), system };
};
