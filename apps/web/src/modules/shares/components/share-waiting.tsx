import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import type { ShareKind } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { meQuery } from "@/modules/auth/api/session.api";
import { confirmOpening } from "@/modules/shares/stores/opened-share.store";
import { SaveElsewhere } from "./save-elsewhere";
import { ShareAvailability } from "./share-availability";
import { ShareHero } from "./share-hero";
import { ShareKindTile } from "./share-kind-tile";

interface ShareWaitingProps {
  kind: ShareKind;
  expiresAt: string | null;
  busy: boolean;
}

export function ShareWaiting({ kind, expiresAt, busy }: ShareWaitingProps) {
  const t = useT();
  const { data: me, isPending } = useQuery({ ...meQuery, refetchOnWindowFocus: false });

  return (
    <div className="flex w-full max-w-80 flex-col items-center">
      <ShareHero
        tile={
          kind === "secret" ? (
            <GlassTile icon={SquareLock02Icon} color="gray" size="hero" />
          ) : (
            <ShareKindTile kind={kind} size="hero" />
          )
        }
        title={t(`shares.page.onceTitle.${kind}`)}
        description={t("shares.page.onceHint")}
        availability={<ShareAvailability expiresAt={expiresAt} />}
      />
      <Button loading={busy} onClick={confirmOpening} className="mt-6.5 h-11 w-full text-sm font-semibold sm:h-10.5">
        {t(`shares.page.see.${kind}`)}
      </Button>
      {!isPending && !me && !busy && <SaveElsewhere kind={kind} />}
    </div>
  );
}
