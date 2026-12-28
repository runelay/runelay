import { ImageUpload01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent } from "react";
import { buttonVariants } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { AVATAR_ACCEPTED_TYPES } from "@/modules/settings/constants/settings.constants";
import { readImageFile } from "@/modules/settings/utils/read-image-file";

interface MemoryFolderPhotoButtonProps {
  replacing: boolean;
  onPick: (image: string) => void;
}

export function MemoryFolderPhotoButton({ replacing, onPick }: MemoryFolderPhotoButtonProps) {
  const t = useT();

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const image = file && (await readImageFile(file, true));
    if (image) onPick(image);
  };

  return (
    <label
      className={cn(
        buttonVariants({ variant: "glass", size: "sm" }),
        "h-11 w-full cursor-pointer focus-within:ring-2 focus-within:ring-ring/25 sm:h-8",
      )}
    >
      <HugeiconsIcon icon={ImageUpload01Icon} size={15} strokeWidth={2} />
      {t(replacing ? "memory.folders.changePhoto" : "memory.folders.pickPhoto")}
      <input type="file" accept={AVATAR_ACCEPTED_TYPES.join(",")} onChange={pick} className="sr-only" />
    </label>
  );
}
