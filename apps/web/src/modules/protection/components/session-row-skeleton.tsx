import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { SettingsRow } from "@/modules/settings/components/settings-row";

export function SessionRowSkeleton() {
  return (
    <SettingsRow
      leading={<Skeleton className="size-7.5 shrink-0 rounded-md" />}
      title={<TextBone className="w-28" />}
      detail={<TextBone className="w-40" />}
    />
  );
}
