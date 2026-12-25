/// <reference types="bun" />
import { expect, test } from "bun:test";
import { confirmsHere } from "../confirms-here";
import { describeSession } from "../describe-session";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)";

test("names the place a session is open in", () => {
  expect(describeSession(`${MAC} Chrome/140.0 Safari/537.36`)).toEqual({
    kind: "browser",
    browser: "Chrome",
    system: "macOS",
  });
  expect(describeSession(`${MAC} Chrome/140.0 Electron/38.0 Safari/537.36`).kind).toBe("macApp");
  expect(describeSession(null)).toEqual({ kind: "browser", browser: null, system: null });
});

test("offers Touch ID only when the account still lists this Mac", () => {
  const status = { supported: true, state: "enrolled", deviceId: "mac" } as const;
  expect(confirmsHere(status, [{ id: "mac" }])).toBe(true);
  expect(confirmsHere(status, [{ id: "other" }])).toBe(false);
  expect(confirmsHere({ ...status, deviceId: null }, [])).toBe(false);
  expect(confirmsHere({ ...status, supported: false }, [{ id: "mac" }])).toBe(false);
});
