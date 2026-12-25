import type { ProtectionView } from "@runelay/shared";
import type { DesktopDeviceStatus } from "@/types/runelay-desktop";

export const confirmsHere = (
  { supported, state, deviceId }: DesktopDeviceStatus,
  devices: Pick<ProtectionView["devices"][number], "id">[],
) => supported && state === "enrolled" && devices.some(({ id }) => deviceId === null || id === deviceId);
