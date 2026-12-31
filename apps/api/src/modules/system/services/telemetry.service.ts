import { fail, ok, type Result, type TelemetryPing, type TelemetryPlatform, type TelemetryView } from "@runelay/shared";
import { env } from "@/config/env";
import { findInstanceAdminId } from "@/modules/auth/repositories/user.repository";
import { GATEWAY_INFO } from "@/modules/gateway/constants/gateway.constants";
import {
  INSTANCE_ID_SETTING_KEY,
  TELEMETRY_ENABLED_SETTING_KEY,
  TELEMETRY_FORBIDDEN_MESSAGE,
  TELEMETRY_INTERVAL_MS,
  TELEMETRY_STARTUP_DELAY_MS,
  TELEMETRY_TIMEOUT_MS,
} from "@/modules/system/constants/telemetry.constants";
import { findSetting, seedSetting, storeSetting } from "@/modules/system/repositories/settings.repository";

export const isTelemetryForcedOff = () => env.RUNELAY_CLOUD_MODE || !env.RUNELAY_TELEMETRY || env.DO_NOT_TRACK;

const readTelemetrySetting = (): Result<boolean> => {
  const stored = findSetting(TELEMETRY_ENABLED_SETTING_KEY);
  return stored.error ? stored : ok(stored.data !== "false");
};

export const isTelemetryEnabled = () => !isTelemetryForcedOff() && readTelemetrySetting().data === true;

export const telemetryPlatform = (): TelemetryPlatform => {
  if (env.RUNELAY_DESKTOP) return "desktop";
  if (env.RUNELAY_DOCKER) return "docker";
  return "bun";
};

export const buildTelemetryPing = (): TelemetryPing | null => {
  const instanceId = seedSetting(INSTANCE_ID_SETTING_KEY, crypto.randomUUID());
  if (instanceId.error) return null;
  return {
    instanceId: instanceId.data,
    version: GATEWAY_INFO.version,
    platform: telemetryPlatform(),
    os: process.platform,
    arch: process.arch,
  };
};

export const sendTelemetryPing = async () => {
  try {
    if (!isTelemetryEnabled()) return false;
    const ping = buildTelemetryPing();
    if (!ping) return false;
    const response = await fetch(env.RUNELAY_TELEMETRY_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(ping),
      signal: AbortSignal.timeout(TELEMETRY_TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const startTelemetry = () => {
  if (isTelemetryForcedOff()) return;
  const send = () => void sendTelemetryPing();
  setTimeout(() => {
    send();
    setInterval(send, TELEMETRY_INTERVAL_MS).unref();
  }, TELEMETRY_STARTUP_DELAY_MS).unref();
};

const isInstanceAdmin = (userId: string) => findInstanceAdminId() === userId;

export const describeTelemetry = (userId: string): Result<TelemetryView> => {
  const forcedOff = isTelemetryForcedOff();
  const stored = readTelemetrySetting();
  if (stored.error) return stored;
  return ok({ enabled: !forcedOff && stored.data, forcedOff, canManage: !forcedOff && isInstanceAdmin(userId) });
};

export const updateTelemetry = (userId: string, enabled: boolean): Result<TelemetryView> => {
  if (!isInstanceAdmin(userId)) return fail("FORBIDDEN", TELEMETRY_FORBIDDEN_MESSAGE);
  if (isTelemetryForcedOff()) return fail("TELEMETRY_UNAVAILABLE");
  const stored = storeSetting(TELEMETRY_ENABLED_SETTING_KEY, String(enabled));
  if (stored.error) return stored;
  return describeTelemetry(userId);
};
