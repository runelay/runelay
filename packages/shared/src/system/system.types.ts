export interface VersionView {
  current: string;
  latest: string | null;
  notes: string | null;
  releaseUrl: string | null;
  updateAvailable: boolean;
  canUpdate: boolean;
  desktop: boolean;
  cloud: boolean;
}

export type TelemetryPlatform = "docker" | "desktop" | "bun";

export interface TelemetryPing {
  instanceId: string;
  version: string;
  platform: TelemetryPlatform;
  os: string;
  arch: string;
}

export interface TelemetryView {
  enabled: boolean;
  forcedOff: boolean;
  canManage: boolean;
}
