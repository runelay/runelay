import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const source = join(root, "native", "touch-id.mm");
const output = join(root, "native", "touch-id.node");
const headers = resolve(dirname(process.execPath), "..", "include", "node");
const MIN_MACOS = "12.0";

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

if (process.platform === "darwin") {
  if (!existsSync(join(headers, "node_api.h"))) {
    fail(`node_api.h was not found in ${headers}. Run this with a Node from nodejs.org, nvm or actions/setup-node, which ship the headers.`);
  }
  const { status, error } = spawnSync(
    "clang++",
    [
      ...["-arch", "arm64", "-arch", "x86_64", `-mmacosx-version-min=${MIN_MACOS}`],
      ...["-std=c++17", "-fobjc-arc", "-fvisibility=hidden", "-Os", "-Wall", "-Wextra", "-Werror"],
      ...["-bundle", "-undefined", "dynamic_lookup", "-isystem", headers],
      ...["-framework", "AppKit", "-framework", "LocalAuthentication", "-weak_framework", "LocalAuthenticationEmbeddedUI"],
      ...[source, "-o", output],
    ],
    { stdio: "inherit" },
  );
  if (error) fail(`clang++ could not run: ${error.message}. Install the Xcode command line tools.`);
  if (status !== 0) fail(`The Touch ID view did not compile (clang++ exit ${status}).`);
}
