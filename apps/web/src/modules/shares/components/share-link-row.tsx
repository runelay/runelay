import type { ShareKind, ShareView } from "@runelay/shared";
import { Button } from "@/components/ui/action/button";
import { formatRelative, formatRemaining } from "@/lib/format";
import { useT } from "@/lib/i18n";

interface ShareLinkRowProps {
  kind: ShareKind;
  share: ShareView;
  mine: boolean;
  onCancel: () => void;
}

export function ShareLinkRow({ kind, share, mine, onCancel }: ShareLinkRowProps) {
  const t = useT();
  const { status, oneTime, outdated, expiresAt, openedAt, creatorName } = share;
  const active = status === "active";
  const opened = openedAt ? t("shares.list.opened", { when: formatRelative(openedAt) }) : t("shares.list.unopened");
  const expiry = expiresAt ? t("shares.list.expires", { time: formatRemaining(expiresAt) }) : t("shares.list.never");
  const tags = [oneTime && active && t("shares.list.oneTime"), outdated && active && t(`shares.list.outdated.${kind}`)];
  const details = [active && opened, !mine && creatorName && t("shares.list.by", { name: creatorName })];

  return (
    <div className="flex min-h-14.5 items-center justify-between gap-3 py-2 pr-2.5 pl-3.5">
      <div className="flex min-w-0 flex-col gap-px">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-medium">
          {active ? expiry : opened}
          {tags.filter(Boolean).map((tag) => (
            <span
              key={String(tag)}
              className="rounded-md bg-foreground/[0.07] px-1.5 text-[11px] leading-[18px] text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </span>
        <span className="text-[12.5px] wrap-anywhere text-muted-foreground empty:hidden">
          {details.filter(Boolean).join(" · ")}
        </span>
      </div>
      {active && (
        <Button
          variant="ghost"
          onClick={onCancel}
          aria-label={t("shares.list.cancelNamed", { name: expiry })}
          className="h-11 bg-foreground/[0.07] px-3 text-foreground sm:h-8.5"
        >
          {t("shares.list.cancel")}
        </Button>
      )}
    </div>
  );
}
