import type { YamlNode } from "@/lib/yaml";
import type { AgentInstallSignals } from "@/types/agent-install.types";

export interface McpTarget {
  id: string;
  name: string;
  install: AgentInstallSignals;
  format: "json" | "yaml";
  serverPath: string;
  files: string[];
  mirrors?: string[];
  lookups?: string[];
  entry: (url: string, authorization: string) => Record<string, YamlNode>;
}

export interface McpTargetDirs {
  configHome?: string;
  kimiHome?: string;
  claudeHome?: string;
}

export interface McpRegistration {
  registered: boolean;
  message: string | null;
}
