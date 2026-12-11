import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CommunityFile } from "@/modules/catalog/utils/community-catalog";

const IGNORED = new Set([".gitkeep"]);

export const readRegularFile = (path: string) =>
  existsSync(path) && lstatSync(path).isFile() ? readFileSync(path, "utf8") : null;

export const readCommunityFiles = (directory: string): CommunityFile[] =>
  existsSync(directory) && lstatSync(directory).isDirectory()
    ? readdirSync(directory)
        .filter((name) => !IGNORED.has(name))
        .map((name) => ({ name, content: readRegularFile(join(directory, name)) }))
    : [];
