import type { Visibility } from "@runelay/shared";
import type { MessageKey } from "@/lib/i18n";

export const skillReachKey = (visibility: Visibility, canPrivatize: boolean, restricted = false): MessageKey => {
  if (visibility === "private") return "skills.add.reach.private";
  if (restricted) return canPrivatize ? "skills.add.reach.restricted" : "skills.add.reach.restrictedLocked";
  return canPrivatize ? "skills.add.reach.shared" : "skills.add.reach.sharedLocked";
};
