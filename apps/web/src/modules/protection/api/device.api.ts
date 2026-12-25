import type { ProtectionMethodAddedView, ProtectionTokenView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { startDeviceWait, waitOf } from "@/modules/protection/stores/device-wait.store";
import { forgetUnlock, unlockTokenFor } from "@/modules/protection/stores/unlock.store";
import type { DesktopDeviceFailure, DesktopDeviceStatus } from "@/types/runelay-desktop";

export const NO_DEVICE: DesktopDeviceStatus = { supported: false, state: "none", deviceId: null };
const DEVICES_PATH = "/protection/devices";
const SILENT_CODES = ["denied", "cancelled", "expired", "cooldown"];

export const deviceStatusQuery = queryOptions({
  queryKey: ["protection", "device"],
  queryFn: async () => (await window.runelayDesktop?.getDeviceStatus?.()) ?? NO_DEVICE,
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
