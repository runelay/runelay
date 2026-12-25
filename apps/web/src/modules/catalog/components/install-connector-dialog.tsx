import type { CatalogConnectorView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Dialog } from "@/components/ui/overlay/dialog";
import { translateError, useT } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/locale";
import { catalogInstallQuery, type InstallOptions } from "@/modules/catalog/api/catalog.api";
import { InstallConnectorForm } from "./install-connector-form";

interface InstallConnectorDialogProps {
  connector: CatalogConnectorView;
  open: boolean;
  newAccount: boolean;
  pending: boolean;
  error: Error | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (options: InstallOptions) => void;
}

export function InstallConnectorDialog({
  connector,
  open,
  newAccount,
  pending,
  error,
  onOpenChange,
  onSubmit,
}: InstallConnectorDialogProps) {
  const t = useT();
  const { name } = connector;
  const details = useQuery({ ...catalogInstallQuery(connector.id, useLocale()), enabled: open });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(newAccount ? "catalog.addAccount.title" : "sources.token.title", { name })}
      description={t("catalog.form.description")}
    >
      {details.data ? (
        <InstallConnectorForm
          details={details.data}
          accountOf={newAccount ? (connector.sourceName ?? connector.id) : undefined}
          pending={pending}
          error={error ? translateError(error) : undefined}
          onSubmit={onSubmit}
        />
      ) : details.isError && !details.isFetching ? (
        <div className="flex flex-col gap-4">
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-pretty text-destructive">
            {translateError(details.error)}
          </p>
          <Button size="sm" variant="glass" className="self-end" onClick={() => details.refetch()}>
            {t("catalog.retry")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4" aria-busy="true">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-9 rounded-md bg-muted/60" />
          </div>
          <Skeleton className="h-9 w-24 self-end rounded-md" />
        </div>
      )}
    </Dialog>
  );
}
