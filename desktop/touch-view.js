import { createRequire } from "node:module";
import { join } from "node:path";

export const loadTouchView = ({ platform = process.platform, load = createRequire(import.meta.url), log = () => {} } = {}) => {
  if (platform !== "darwin") return null;
  try {
    return load(join(import.meta.dirname, "native", "touch-id.node"));
  } catch (error) {
    log(`touch id view: ${error instanceof Error ? error.message : error}`);
    return null;
  }
};
