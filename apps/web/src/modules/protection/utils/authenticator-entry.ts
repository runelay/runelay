const GROUP = /.{1,4}/g;
const LINE = /.{1,16}/g;

export const keyLines = (secret: string) =>
  (secret.match(LINE) ?? []).map((line) => (line.match(GROUP) ?? []).join(" "));

export const entryName = (uri: string) => new URL(uri).searchParams.get("issuer") ?? "runelay";
