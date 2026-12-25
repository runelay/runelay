import type { SecretVaultView, SecretView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { FadeIn } from "@/components/ui/display/fade-in";
import { Skeleton } from "@/components/ui/display/skeleton";
import { ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { secretQuery } from "@/modules/secrets/api/secrets.api";
import { SecretDetail } from "./secret-detail";

interface SecretDetailPaneProps {
  id: string;
  listed?: SecretView;
  vaults: SecretVaultView[];
  onBack: () => void;
  onClose: () => void;
}

export function SecretDetailPane({ id, listed, vaults, onBack, onClose }: SecretDetailPaneProps) {
  const t = useT();
  const { data, error, refetch } = useQuery({ ...secretQuery(id), placeholderData: listed });
  const gone = error instanceof ApiError && error.status === 404;

  if (error && (gone || !data)) {
    return (
      <div role="alert" className="m-auto flex max-w-xs flex-col items-center gap-4 p-6 text-center">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold">{t(gone ? "secrets.detail.goneTitle" : "secrets.loadFailed")}</p>
          {gone && (
            <p className="text-[13px] text-pretty text-muted-foreground">{t("secrets.detail.goneDescription")}</p>
          )}
        </div>
        <Button variant="glass" onClick={gone ? onBack : () => refetch()} className="h-11 sm:h-8">
          {t(gone ? "secrets.detail.back" : "secrets.retry")}
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div aria-busy="true" className="flex w-full flex-col gap-4 px-4 pt-4 lg:px-5 lg:pt-5">
        <div className="flex items-center gap-3.5">
          <Skeleton className="size-13 rounded-xl" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    );
  }

  return (
    <FadeIn key={id} className="flex min-h-full flex-col">
      <SecretDetail secret={data} vaults={vaults} onBack={onBack} onClose={onClose} />
    </FadeIn>
  );
}
