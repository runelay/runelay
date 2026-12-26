import { useT } from "@/lib/i18n";

export function LiveBadge() {
  const t = useT();

  return (
    <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-success/10 px-2 py-0.5 text-[12px] font-medium text-success">
      <span className="relative flex size-1.5">
        <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
        <span className="relative size-1.5 rounded-full bg-success" />
      </span>
      {t("activity.live")}
    </span>
  );
}
