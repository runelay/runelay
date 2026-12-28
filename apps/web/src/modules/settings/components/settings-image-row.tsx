import type { ChangeEvent, ReactNode } from "react";
import { buttonVariants } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { AVATAR_ACCEPTED_TYPES } from "@/modules/settings/constants/settings.constants";
import { readImageFile } from "@/modules/settings/utils/read-image-file";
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
    const image = await readImageFile(file);
    if (image) onPick(image);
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
