import type { HttpVerb } from "@/modules/connectors/types/connector.types";

export const CLIENT_INFO = { name: "runelay", version: "1.5.5" };

export const OPENAPI_VERBS: HttpVerb[] = ["get", "post", "put", "patch", "delete"];

export const ERROR_BODY_PREVIEW = 500;

// Meta refuses every call of a session opened before it updated its tools, until the client opens a new one.
// Anchored on purpose: a tool that only quotes this inside its own error may already have run.
export const STALE_TOOLS_PATTERN =
  /^Tool definitions have changed since your session started\. Please ask the user to restart the MCP client/;
export const RECONNECT_COOLDOWN_MS = 30_000;

export const SEARCH_CONNECT_WAIT_MS = 5_000;

export const CONNECT_TIMEOUT_MS = 120_000;

export const DOT_SEGMENT_MESSAGE =
  'Um valor usado no caminho não pode ficar vazio nem ser "." ou "..": ele mudaria a operação chamada.';

export const OPERATION_ORIGIN_MESSAGE =
  "A spec aponta esta operação para outro endereço, diferente do endereço da conexão. Nada foi enviado.";
