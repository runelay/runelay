import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MANIFEST_NAME, parseVersion, sha256File, SIGNATURE_NAME, versionLine } from "../update.js";

const INSTALLERS = /^runelay-(mac|win|linux)-[A-Za-z0-9_]+\.(dmg|zip|exe|AppImage)$/;

if (process.argv.includes("--generate-key")) {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicPem = publicKey.export({ type: "spki", format: "pem" });
  writeFileSync(
    join(import.meta.dirname, "..", "update-key.js"),
    `export const UPDATE_PUBLIC_KEY = ${JSON.stringify(publicPem)};\n`,
  );
  process.stdout.write(privateKey.export({ type: "pkcs8", format: "pem" }));
  process.exit(0);
}

const directory = process.argv[2];
const secret = process.env.RUNELAY_UPDATE_SIGNING_KEY;
if (!directory || !secret) {
  console.error("usage: RUNELAY_UPDATE_SIGNING_KEY=<pem> node scripts/sign-update-manifest.js <release-dir>");
  process.exit(1);
}

const installers = readdirSync(directory).filter((name) => INSTALLERS.test(name)).sort();
if (installers.length === 0) {
  console.error(`no installers found in ${directory}`);
  process.exit(1);
}

const feeds = readdirSync(directory).filter((name) => /^latest.*\.yml$/.test(name));
const versions = new Set(feeds.map((name) => /^version: *(\S+) *$/m.exec(readFileSync(join(directory, name), "utf8"))?.[1]));
const [version] = versions;
if (versions.size !== 1 || !parseVersion(version)) {
  console.error(`expected one release version in the latest*.yml files of ${directory}, found: ${[...versions].join(", ") || "none"}`);
  process.exit(1);
}

let manifest = `${versionLine(version)}\n`;
for (const name of installers) {
  const hash = await sha256File(join(directory, name));
  manifest += `${hash}  ${name}\n`;
}
const signature = sign(null, Buffer.from(manifest, "utf8"), createPrivateKey(secret)).toString("base64");
writeFileSync(join(directory, MANIFEST_NAME), manifest);
writeFileSync(join(directory, SIGNATURE_NAME), `${signature}\n`);
console.log(`signed ${installers.length} installers of ${version} into ${MANIFEST_NAME}`);
