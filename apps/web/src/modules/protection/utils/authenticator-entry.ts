export const entryName = (uri: string) => new URL(uri).searchParams.get("issuer") ?? "runelay";
