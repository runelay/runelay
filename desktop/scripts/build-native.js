import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const output = join(root, "native", "touch-id.node");
const headers = resolve(dirname(process.execPath), "..", "include", "node");
const MIN_MACOS = "12.0";
const ARCHS = ["arm64", "x86_64"];

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const run = (command, args, capture = false) => {
  const { status, error, stdout } = spawnSync(command, args, { stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"], encoding: "utf8" });
  if (error) fail(`${command} could not run: ${error.message}. Install Xcode or its command line tools.`);
  if (status !== 0) fail(`The Touch ID view did not compile (${command} exit ${status}).`);
  return stdout?.trim();
};

const build = (folder) => {
  const sdk = run("xcrun", ["--sdk", "macosx", "--show-sdk-path"], true);
  const swiftLibraries = join(dirname(run("xcrun", ["--find", "swiftc"], true)), "..", "lib", "swift", "macosx");
  const slices = ARCHS.map((arch) => {
    const enclave = join(folder, `enclave-${arch}.o`);
    const slice = join(folder, `touch-id-${arch}.node`);
    run("xcrun", [
      ...["swiftc", "-c", "-parse-as-library", "-O", "-warnings-as-errors", "-module-name", "RunelayEnclave"],
      ...["-sdk", sdk, "-target", `${arch}-apple-macos${MIN_MACOS}`, join(root, "native", "enclave.swift"), "-o", enclave],
    ]);
    run("xcrun", [
      ...["clang++", "-arch", arch, "-isysroot", sdk, `-mmacosx-version-min=${MIN_MACOS}`],
      ...["-std=c++17", "-fobjc-arc", "-fvisibility=hidden", "-Os", "-Wall", "-Wextra", "-Werror"],
      ...["-bundle", "-undefined", "dynamic_lookup", "-isystem", headers],
      ...["-L", join(sdk, "usr", "lib", "swift"), "-L", swiftLibraries],
      ...["-framework", "AppKit", "-framework", "LocalAuthentication", "-weak_framework", "LocalAuthenticationEmbeddedUI"],
      ...[join(root, "native", "touch-id.mm"), enclave, "-o", slice],
    ]);
    return slice;
  });
  run("xcrun", ["lipo", "-create", ...slices, "-output", output]);
};

if (process.platform === "darwin") {
  if (!existsSync(join(headers, "node_api.h"))) {
    fail(`node_api.h was not found in ${headers}. Run this with a Node from nodejs.org, nvm or actions/setup-node, which ship the headers.`);
  }
  const folder = mkdtempSync(join(tmpdir(), "runelay-native-"));
  process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
  build(folder);
}
