import { join } from "node:path";
import type { AgentInstallSignals } from "@/types/agent-install.types";

export const agentInstallSignalsFor = (home: string, platform: NodeJS.Platform = process.platform) => {
  const bin = (...commands: string[]) => commands.map((command) => join(home, ".local", "bin", command));
  const apps = (...bundles: string[]) =>
    platform === "darwin"
      ? bundles.flatMap((bundle) => [join("/Applications", bundle), join(home, "Applications", bundle)])
      : [];
  const cli = (commands: string[], paths: string[] = []): AgentInstallSignals => ({
    commands,
    paths: [...bin(...commands), ...paths],
  });
  return {
    claude: cli(["claude"], [join(home, ".claude", "local", "claude")]),
    codex: cli(["codex"], apps("Codex.app")),
    grok: cli(["grok"]),
    cursor: cli(["cursor", "cursor-agent"], apps("Cursor.app")),
    gemini: cli(["gemini"]),
    antigravity: cli(["antigravity"], apps("Antigravity.app")),
    opencode: cli(["opencode"], [join(home, ".opencode", "bin", "opencode")]),
    kimi: cli(["kimi"]),
    hermes: cli(["hermes"]),
    openclaw: cli(["openclaw"]),
    mausbot: cli(["mausbot", "openmausbot"]),
  };
};
