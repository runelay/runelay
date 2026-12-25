import type { SourceConfig } from "@runelay/shared";

export const sourceOrigin = (config: SourceConfig): string | null => {
  const address = config.kind === "mcp" ? config.url : config.kind === "openapi" ? config.baseUrl : null;
  const url = URL.parse(address ?? "");
  return url && (url.protocol === "https:" || url.protocol === "http:") ? url.origin : null;
};
