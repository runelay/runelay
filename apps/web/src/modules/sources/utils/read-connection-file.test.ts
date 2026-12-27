import { expect, test } from "bun:test";
import { readConnectionFile } from "./read-connection-file";

test("reads a single configuration for review", async () => {
  for (const filename of [".claude.json", "config.TOML"]) {
    const content = filename.endsWith("json") ? '{"mcpServers":{}}' : "[mcp_servers]";
    expect(await readConnectionFile([new File(["\uFEFF", content], filename)])).toEqual({ filename, content });
  }
});

test("rejects multiple, unsupported, empty, binary and oversized files before import", async () => {
  const file = new File(["{}"], "mcp.json");
  expect(await readConnectionFile([file, file])).toBe("sources.import.format");
  expect(await readConnectionFile([new File(["{}"], "key.txt")])).toBe("sources.import.format");
  for (const input of ["  ", "a\0b"])
    expect(await readConnectionFile([new File([input], "mcp.json")])).toBe("sources.import.invalid");
  Object.defineProperty(file, "size", { value: 26 * 1024 * 1024 });
  expect(await readConnectionFile([file])).toBe("sources.import.tooLarge");
});
