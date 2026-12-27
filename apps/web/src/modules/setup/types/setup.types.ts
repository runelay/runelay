export type SetupStepId = "desktop" | "agents" | "accounts";

export interface KeyUsage {
  id: string;
  name: string;
  lastRequest: string | null;
}

export interface ManualKeyRequest {
  client: string;
  name: string;
}
