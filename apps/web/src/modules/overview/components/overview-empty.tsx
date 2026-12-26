import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { buttonVariants } from "@/components/ui/action/button";
import { formatList } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { usedKeyNames } from "@/modules/setup/utils/key-usage";

export function OverviewEmpty() {
  const t = useT();
  const { data: apiKeys } = useQuery(ownApiKeysQuery());
  const usedKeys = usedKeyNames(apiKeys);
  const live = usedKeys.length > 0;

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-background px-6 py-8 text-center shadow-xs">
      <HugeiconsIcon icon={RailKeyIcon} size={22} strokeWidth={1.5} className="text-muted-foreground" />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold">{t("overview.empty.title")}</p>
        <p className="text-[13px] text-pretty text-muted-foreground">
          {live
            ? t.plural("overview.empty.live", usedKeys.length, { keys: formatList(usedKeys) })
            : t("overview.empty.description")}
        </p>
      </div>
      {!live && (
        <Link to="/api-keys" className={buttonVariants({ size: "sm" })}>
          {t("overview.empty.action")}
        </Link>
      )}
    </div>
  );
}
