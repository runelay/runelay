import type { ProtectionMethodAddedView, ProtectionTokenView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { readProtection } from "@/modules/protection/api/protection.api";
import { isDeviceWaiting, startDeviceWait, waitOf } from "@/modules/protection/stores/device-wait.store";
import { forgetUnlock, unlockTokenFor } from "@/modules/protection/stores/unlock.store";
import { confirmsHere } from "@/modules/protection/utils/confirms-here";
import type { DesktopDeviceFailure, DesktopDeviceStatus } from "@/types/runelay-desktop";

export const NO_DEVICE: DesktopDeviceStatus = { supported: false, state: "none", deviceId: null };
const DEVICES_PATH = "/protection/devices";
const SILENT_CODES = ["denied", "cancelled", "expired", "cooldown"];

const readDeviceStatus = async () => (await window.runelayDesktop?.getDeviceStatus?.()) ?? NO_DEVICE;

export const deviceStatusQuery = queryOptions({
  queryKey: ["protection", "device"],
  queryFn: readDeviceStatus,
});

const refuse = (failure: DesktopDeviceFailure): null => {
  const { code, error } = failure;
  const wait = waitOf(failure);
  if (wait) startDeviceWait(wait);
  if (SILENT_CODES.includes(code)) return null;
  throw new Error(error);
};

export const unlockWithDevice = async (): Promise<ProtectionTokenView | null> => {
  const result = await window.runelayDesktop?.unlockWithDevice?.();
  if (!result) return null;
  return result.error === null ? result : refuse(result);
};

export const unlockHere = async (): Promise<ProtectionTokenView | null> => {
  if (isDeviceWaiting()) return null;
  const device = await readDeviceStatus();
  if (!device.supported || device.state !== "enrolled") return null;
  const { devices } = await readProtection();
  return confirmsHere(device, devices) ? unlockWithDevice() : null;
};

export const enrollDevice = async (retried = false): Promise<ProtectionMethodAddedView | null> => {
  const enroll = window.runelayDesktop?.enrollDevice;
  const token = enroll && (await unlockTokenFor(DEVICES_PATH));
  if (!token) return null;
  const result = await enroll(token);
  if (result.error === null) return result;
  if (result.code !== "needsUnlock" || retried) return refuse(result);
  forgetUnlock();
  return enrollDevice(true);
};
