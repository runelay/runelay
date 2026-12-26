import type { Visibility } from "@runelay/shared";
import type { MessageKey } from "@/lib/i18n";

export const skillReachKey = (visibility: Visibility, canPrivatize: boolean): MessageKey => {
  if (visibility === "private") return "skills.add.reach.private";
  if (canPrivatize) return "skills.add.reach.shared";
  return "skills.add.reach.sharedLocked";
};
