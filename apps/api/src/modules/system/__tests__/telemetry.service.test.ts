import { afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { TelemetryView } from "@runelay/shared";
import { db } from "@/db/connection";
import { GATEWAY_INFO } from "@/modules/gateway/constants/gateway.constants";
import { sendTelemetryPing, startTelemetry } from "@/modules/system/services/telemetry.service";
import { body, call, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";

let owner: TestAccount;
let member: TestAccount;
const restores: (() => void)[] = [];

const mockFetch = () => {
  const spy = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(async () => new Response(null, { status: 204 }), { preconnect: globalThis.fetch.preconnect }),
  );
  restores.push(() => spy.mockRestore());
  return spy;
};

const sentBody = (spy: ReturnType<typeof mockFetch>) => {
  const init = spy.mock.calls[0]?.[1] as RequestInit;
  return JSON.parse(String(init.body));
};

const setTelemetry = (cookie: string, enabled: boolean) =>
  call("/v1/system/telemetry", { method: "PATCH", cookie, json: { enabled } });

beforeAll(async () => {
  resetDatabase();
  owner = await signUp("Telemetry Owner");
  member = await signUp("Telemetry Member");
});

beforeEach(() => {
  db.run("DELETE FROM settings");
});

afterEach(() => {
  for (const restore of restores.splice(0).reverse()) restore();
});

describe("ping", () => {
  test("sends only the anonymous fields to the telemetry endpoint", async () => {
    const spy = mockFetch();
    expect(await sendTelemetryPing()).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://runelay.cloud/v1/telemetry/ping");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    const payload = sentBody(spy);
    expect(Object.keys(payload).sort()).toEqual(["arch", "instanceId", "os", "platform", "version"]);
    expect(payload).toMatchObject({
      version: GATEWAY_INFO.version,
      platform: "bun",
      os: process.platform,
      arch: process.arch,
    });
    expect(payload.instanceId).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("keeps the same instance id across pings", async () => {
    const spy = mockFetch();
    await sendTelemetryPing();
    await sendTelemetryPing();
    const [first, second] = spy.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)));
    expect(first.instanceId).toBe(second.instanceId);
  });

  test("reports the platform and honors a custom endpoint", async () => {
    restores.push(withEnv("RUNELAY_DOCKER", true));
    restores.push(withEnv("RUNELAY_TELEMETRY_URL", "http://localhost:9000/ping"));
    const docker = mockFetch();
    await sendTelemetryPing();
    expect(docker.mock.calls[0]?.[0]).toBe("http://localhost:9000/ping");
    expect(sentBody(docker).platform).toBe("docker");
    restores.push(withEnv("RUNELAY_DESKTOP", true));
    docker.mockClear();
    await sendTelemetryPing();
    expect(sentBody(docker).platform).toBe("desktop");
  });

  test("does not send when the admin turned it off", async () => {
    expect((await setTelemetry(owner.cookie, false)).status).toBe(200);
    const spy = mockFetch();
    expect(await sendTelemetryPing()).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  test("does not send when RUNELAY_TELEMETRY is off", async () => {
    restores.push(withEnv("RUNELAY_TELEMETRY", false));
    const spy = mockFetch();
    expect(await sendTelemetryPing()).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  test("does not send with DO_NOT_TRACK", async () => {
    restores.push(withEnv("DO_NOT_TRACK", true));
    const spy = mockFetch();
    expect(await sendTelemetryPing()).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  test("never sends in cloud mode", async () => {
    restores.push(withEnv("RUNELAY_CLOUD_MODE", true));
    const spy = mockFetch();
    expect(await sendTelemetryPing()).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  test("keeps a failed ping preparation out of the server rejection handler", async () => {
    const spy = mockFetch();
    const uuid = spyOn(crypto, "randomUUID").mockImplementation(() => {
      throw new Error("unavailable");
    });
    restores.push(() => uuid.mockRestore());
    expect(await sendTelemetryPing()).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  test("swallows network errors", async () => {
    const spy = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(() => Promise.reject(new Error("offline")), { preconnect: globalThis.fetch.preconnect }),
    );
    restores.push(() => spy.mockRestore());
    expect(await sendTelemetryPing()).toBe(false);
  });
});

describe("schedule", () => {
  const captureTimers = () => {
    const timer = { unref: () => timer };
    const timeouts: (() => void)[] = [];
    const intervals: (() => void)[] = [];
    const timeout = spyOn(globalThis, "setTimeout").mockImplementation(((callback: () => void) => {
      timeouts.push(callback);
      return timer;
    }) as unknown as typeof setTimeout);
    const interval = spyOn(globalThis, "setInterval").mockImplementation(((callback: () => void) => {
      intervals.push(callback);
      return timer;
    }) as unknown as typeof setInterval);
    restores.push(
      () => timeout.mockRestore(),
      () => interval.mockRestore(),
    );
    return { timeouts, intervals };
  };

  test("pings after startup and then on an interval", async () => {
    const spy = mockFetch();
    const { timeouts, intervals } = captureTimers();
    startTelemetry();
    expect(timeouts).toHaveLength(1);
    timeouts[0]?.();
    expect(intervals).toHaveLength(1);
    intervals[0]?.();
    await Bun.sleep(0);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  test("schedules nothing when forced off", () => {
    restores.push(withEnv("DO_NOT_TRACK", true));
    const { timeouts } = captureTimers();
    startTelemetry();
    expect(timeouts).toHaveLength(0);
  });
});

describe("setting", () => {
  test("is on by default and only the instance admin changes it", async () => {
    const asOwner = await body<TelemetryView>(await call("/v1/system/telemetry", { cookie: owner.cookie }));
    expect(asOwner.data).toEqual({ enabled: true, forcedOff: false, canManage: true });
    const asMember = await body<TelemetryView>(await call("/v1/system/telemetry", { cookie: member.cookie }));
    expect(asMember.data.canManage).toBe(false);
    expect((await setTelemetry(member.cookie, false)).status).toBe(403);
    const updated = await body<TelemetryView>(await setTelemetry(owner.cookie, false));
    expect(updated.data.enabled).toBe(false);
  });

  test("reports the environment override and refuses changes under it", async () => {
    restores.push(withEnv("DO_NOT_TRACK", true));
    const view = await body<TelemetryView>(await call("/v1/system/telemetry", { cookie: owner.cookie }));
    expect(view.data).toEqual({ enabled: false, forcedOff: true, canManage: false });
    expect((await setTelemetry(owner.cookie, true)).status).toBe(409);
  });
});
