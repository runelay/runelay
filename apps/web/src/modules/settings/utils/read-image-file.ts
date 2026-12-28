import { translate } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { AVATAR_ACCEPTED_TYPES, AVATAR_MAX_UPLOAD_BYTES } from "@/modules/settings/constants/settings.constants";
import { resizeAvatar } from "./resize-avatar";

export const readImageFile = async (file: File, transparent = false) => {
  if (!AVATAR_ACCEPTED_TYPES.includes(file.type)) {
    toast(translate("settings.profile.invalidImageType"), "error");
    return null;
  }
  if (file.size > AVATAR_MAX_UPLOAD_BYTES) {
    toast(translate("settings.profile.imageTooLarge"), "error");
    return null;
  }
  const image = await resizeAvatar(file, transparent).catch(() => null);
  if (!image) toast(translate("settings.profile.unreadableImage"), "error");
  return image;
};
