import type { MeView } from "@runelay/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { ME_QUERY_KEY } from "@/lib/query-client";
import { type ShareTarget, sharesQuery } from "@/modules/shares/api/shares.api";
import { useCancelShare } from "@/modules/shares/hooks/use-cancel-share";
import { ShareLinkGroup } from "./share-link-group";

interface ShareLinksProps {
  target: ShareTarget;
  onCancelled: (shareId: string) => void;
}

export function ShareLinks({ target, onCancelled }: ShareLinksProps) {
  const t = useT();
  const { data: shares = [], isError, refetch } = useQuery(sharesQuery(target));
  const cancel = useCancelShare(target);
  const myId = useQueryClient().getQueryData<MeView>(ME_QUERY_KEY)?.user.id;

  const cancelOne = (shareId: string) => {
    onCancelled(shareId);
    cancel.mutate(shareId);
  };

  if (isError && shares.length === 0) {
    return (
      <div role="alert" className="mt-4 flex items-center justify-between gap-3 pl-1 text-[13px] text-muted-foreground">
        {t("shares.list.failed")}
        <Button variant="ghost" onClick={() => refetch()} className="h-11 sm:h-8">
          {t("shares.page.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="contents">
      <ShareLinkGroup
        kind={target.kind}
        title={t("shares.list.active")}
        shares={shares.filter(({ status }) => status === "active")}
        myId={myId}
        onCancel={cancelOne}
      />
      <ShareLinkGroup
        kind={target.kind}
        title={t("shares.list.used")}
        shares={shares.filter(({ status }) => status === "used")}
        myId={myId}
        onCancel={cancelOne}
      />
    </div>
  );
}
