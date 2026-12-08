import { existsSync } from "node:fs";
import type { AgentInstallSignals, Which } from "@/types/agent-install.types";

export const bunWhich: Which = (command) => Bun.which(command);

export const hasInstallEvidence = (
  signals: AgentInstallSignals | undefined,
  which: Which = bunWhich,
  exists: (path: string) => boolean = existsSync,
) => Boolean(signals && (signals.commands.some((command) => which(command)) || signals.paths.some(exists)));
