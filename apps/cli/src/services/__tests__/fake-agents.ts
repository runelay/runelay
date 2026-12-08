import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const installAgent = (root: string, ...commands: string[]) => {
  const bin = join(root, ".local", "bin");
  mkdirSync(bin, { recursive: true });
  for (const command of commands) writeFileSync(join(bin, command), "", { mode: 0o755 });
};
