export interface AgentInstallSignals {
  commands: string[];
  paths: string[];
}

export type Which = (command: string) => string | null;
