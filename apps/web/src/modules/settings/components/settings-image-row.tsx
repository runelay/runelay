import type { ChangeEvent, ReactNode } from "react";
import { buttonVariants } from "@/components/ui/action/button";
import { translate, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { AVATAR_ACCEPTED_TYPES, AVATAR_MAX_UPLOAD_BYTES } from "@/modules/settings/constants/settings.constants";
import { resizeAvatar } from "@/modules/settings/utils/resize-avatar";
import { SettingsConfirm } from "./settings-confirm";
import { SettingsRow } from "./settings-row";

interface SettingsImageRowProps {
  leading: ReactNode;
  title: string;
  pickLabel: string;
  removeTitle: string;
  removeDescription: string;
  present: boolean;
  busy: boolean;
  editable?: boolean;
  onPick: (image: string) => void;
  onRemove: () => void;
}

export function SettingsImageRow({
  leading,
  title,
  pickLabel,
  removeTitle,
  removeDescription,
  present,
  busy,
  editable = true,
  onPick,
  onRemove,
}: SettingsImageRowProps) {
  const t = useT();

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!AVATAR_ACCEPTED_TYPES.includes(file.type)) {
      toast(translate("settings.profile.invalidImageType"), "error");
      return;
    }
    if (file.size > AVATAR_MAX_UPLOAD_BYTES) {
      toast(translate("settings.profile.imageTooLarge"), "error");
      return;
    }
    const image = await resizeAvatar(file).catch(() => null);
    if (image) onPick(image);
    else toast(translate("settings.profile.unreadableImage"), "error");
  };

  return (
    <SettingsRow leading={leading} title={title} detail={editable ? t("settings.profile.imageHint") : undefined}>
      {editable && (
        <>
          {present && (
            <SettingsConfirm
              label={t("settings.profile.remove")}
              title={removeTitle}
              description={removeDescription}
              loading={busy}
              onConfirm={onRemove}
            />
          )}
          <label
            data-sound="tap"
            aria-disabled={busy || undefined}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "h-11 cursor-pointer bg-foreground/[0.06] text-foreground focus-within:ring-2 focus-within:ring-ring/25 aria-disabled:pointer-events-none aria-disabled:opacity-50 sm:h-8",
            )}
          >
            {pickLabel}
            <input
              type="file"
              accept={AVATAR_ACCEPTED_TYPES.join(",")}
              disabled={busy}
              onChange={pick}
              className="sr-only"
            />
          </label>
        </>
      )}
    </SettingsRow>
  );
}
