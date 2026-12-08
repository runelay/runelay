import { join } from "node:path";
import { agentInstallSignalsFor } from "@/constants/agent-install.constants";
import type { AgentSpec } from "@/types/json-report.types";
import type { McpTargetDirs } from "@/types/mcp-target.types";

export const agentSpecsFor = (home: string, dirs: McpTargetDirs = {}): AgentSpec[] => [
  {
    id: "claude",
    name: "Claude Code",
    install: agentInstallSignalsFor(home).claude,
    command: "claude",
    mcpFile: join(dirs.claudeHome ?? home, ".claude.json"),
    mcpFormat: "json",
  },
  {
    id: "codex",
    name: "Codex",
    install: agentInstallSignalsFor(home).codex,
    mcpFile: join(home, ".codex", "config.toml"),
    mcpFormat: "toml",
  },
  {
    id: "grok",
    name: "Grok",
    install: agentInstallSignalsFor(home).grok,
    mcpFile: join(home, ".grok", "config.toml"),
    mcpFormat: "toml",
  },
  { id: "cursor", name: "Cursor", install: agentInstallSignalsFor(home).cursor },
  { id: "gemini", name: "Gemini", install: agentInstallSignalsFor(home).gemini },
  {
    id: "antigravity",
    name: "Antigravity",
    install: agentInstallSignalsFor(home).antigravity,
  },
  { id: "opencode", name: "OpenCode", install: agentInstallSignalsFor(home).opencode },
  { id: "hermes", name: "Hermes Agent", install: agentInstallSignalsFor(home).hermes },
  { id: "openclaw", name: "OpenClaw", install: agentInstallSignalsFor(home).openclaw },
  { id: "mausbot", name: "MausBot", install: agentInstallSignalsFor(home).mausbot },
  { id: "kimi", name: "Kimi Code", install: agentInstallSignalsFor(home).kimi },
];
