import type { MessageKey } from "@/lib/i18n";

const SHARE_TOOL = /^(share|open_share|cancel_share)(?:_(?:secret|memory|skill))?:(.+)$/;

const LABEL: Record<string, MessageKey> = {
  share: "shares.activity.created",
  open_share: "shares.activity.opened",
  cancel_share: "shares.activity.cancelled",
};

export const shareEvent = (source: string, tool: string) => {
  const [, action = "", name = ""] = (source === "runelay" && SHARE_TOOL.exec(tool)) || [];
  const key = LABEL[action];
  return key ? { key, name } : null;
};
