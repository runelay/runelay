import type { ClientId } from "@/constants/clients.constants";
import type { AgentInstallSignals } from "@/types/agent-install.types";
import type { InstructionFile } from "@/types/context.types";
import type { McpTarget } from "@/types/mcp-target.types";
import type { ManualMemoryStep, NativeMemoryTarget } from "@/types/native-memory.types";

export interface DoctorCheck {
  status: "ok" | "warn" | "info";
  label: string;
  details: string[];
  fix?: string;
  kind?: string;
  paths?: string[];
}

export interface ManualInstructionStep {
  agent: string;
  detect: string;
  install?: AgentInstallSignals;
  step: string;
}

export interface DoctorInput {
  nativeMemory: NativeMemoryTarget[];
  manualMemory: ManualMemoryStep[];
  manualInstructions?: ManualInstructionStep[];
  clientConfigs: Partial<Record<ClientId, string>>;
  clientInstalled?: (client: ClientId) => boolean;
  mcpTargets: McpTarget[];
  instructionFiles: InstructionFile[];
  projectsDir: string;
  extraMemoryDirs: string[];
  skillDirs: string[];
  lastPushAt: number | null;
}

export interface InstructionConflict {
  path: string;
  line: number;
  text: string;
}
