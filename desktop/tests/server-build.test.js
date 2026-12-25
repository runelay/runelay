import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SERVER_BUILD_FLAGS } from "../scripts/server-flags.js";

test("Docker compiles the server with the same flags as the desktop build", () => {
  const dockerfile = readFileSync(join(import.meta.dirname, "..", "..", "Dockerfile"), "utf8");
  expect(dockerfile).toContain(`bun build ${SERVER_BUILD_FLAGS.join(" ")} apps/api/src/index.ts`);
});
