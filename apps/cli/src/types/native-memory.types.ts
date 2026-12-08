import type { Result } from "@runelay/shared";
import type { AgentInstallSignals } from "@/types/agent-install.types";

export interface NativeMemorySetting {
  key: string;
  value: boolean | string;
  mode?: "set" | "include";
}

export interface NativeMemoryTarget {
  agent: string;
  detect: string[];
  install: AgentInstallSignals;
  file: string;
  format: "json" | "toml" | "yaml";
  settings: NativeMemorySetting[];
}

export interface ManualMemoryStep {
  agent: string;
  detect: string[];
  install: AgentInstallSignals;
  step: string;
}

export interface NativeMemoryOutcome {
  target: NativeMemoryTarget;
  result: Result<string[]>;
}
