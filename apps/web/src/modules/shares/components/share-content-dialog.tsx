import type { ShareKind } from "@runelay/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { shareContentQuery } from "@/modules/shares/api/share-content.api";
import { ReviewNotice } from "./review-notice";
import { ShareDialog } from "./share-dialog";
import { ShareKindTile } from "./share-kind-tile";

interface ShareContentDialogProps {
  kind: Exclude<ShareKind, "secret">;
  slug: string;
  name: string;
  linked?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareContentDialog({ kind, slug, name, linked = 0, open, onOpenChange }: ShareContentDialogProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const query = shareContentQuery(kind, slug);
  const { data: content, isFetching, isError, refetch } = useQuery({ ...query, enabled: open });
  const failed = isError && !isFetching;
  const tooLarge = content?.fits === false;

  const read = async () => {
    const { payload } = content ?? (await queryClient.fetchQuery(query));
    return payload;
  };

  return (
    <ShareDialog
      open={open}
      onOpenChange={onOpenChange}
      target={{ kind, id: slug, name }}
      tile={<ShareKindTile kind={kind} size="panel" />}
      read={read}
      preparing={open && isFetching}
      blocked={failed || tooLarge}
      notes={
        <div className="mt-3 flex flex-col gap-3 empty:hidden">
          {linked > 0 && (
            <p className="px-3.5 text-[12.5px] text-pretty text-muted-foreground">
              {t.plural("shares.linked", linked)}
            </p>
          )}
          {content && <ReviewNotice about="credentials" findings={content.credentials} />}
          {tooLarge && (
            <p role="alert" className="px-3.5 text-[13px] text-destructive">
              {t("shares.tooLarge")}
            </p>
          )}
          {failed && (
            <div role="alert" className="flex items-center justify-between gap-3 pl-3.5 text-[13px]">
              {t("shares.content.failed")}
              <Button variant="ghost" onClick={() => refetch()} className="h-11 sm:h-8">
                {t("shares.page.retry")}
              </Button>
            </div>
          )}
        </div>
      }
    />
  );
}
