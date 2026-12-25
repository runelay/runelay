import { expect, test } from "bun:test";
import { serverEnv } from "../server-env.js";

const envWith = (inherited) =>
  serverEnv({
    inherited: { HOME: "/home/ana", PATH: "/usr/bin", ...inherited },
    secrets: { secret: "secret", setupToken: "token" },
    dataDir: "/data",
    webDist: "/web",
    origin: "http://127.0.0.1:4312",
    port: 4312,
  });

test("the server gets 1024 outgoing requests unless the user chose another limit", () => {
  expect(envWith({}).BUN_CONFIG_MAX_HTTP_REQUESTS).toBe("1024");
  expect(envWith({ BUN_CONFIG_MAX_HTTP_REQUESTS: "" }).BUN_CONFIG_MAX_HTTP_REQUESTS).toBe("1024");
  expect(envWith({ BUN_CONFIG_MAX_HTTP_REQUESTS: "300" }).BUN_CONFIG_MAX_HTTP_REQUESTS).toBe("300");
});

test("the server receives only the variables it needs", () => {
  expect(envWith({ GITHUB_TOKEN: "private" })).toEqual({
    HOME: "/home/ana",
    USERPROFILE: undefined,
    SYSTEMROOT: undefined,
    PATH: "/usr/bin",
    BUN_CONFIG_MAX_HTTP_REQUESTS: "1024",
    RUNELAY_SECRET: "secret",
    RUNELAY_SETUP_TOKEN: "token",
    RUNELAY_DATA: "/data",
    RUNELAY_DESKTOP: "true",
    RUNELAY_ENABLE_STDIO: "true",
    WEB_DIST: "/web",
    PUBLIC_URL: "http://127.0.0.1:4312",
    HOST: "127.0.0.1",
    PORT: "4312",
  });
});
