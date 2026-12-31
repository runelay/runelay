import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { translateError, useT } from "@/lib/i18n";

export function Notice({ query }: { query: { error: Error | null; refetch: () => unknown } }) {
  const t = useT();
  return query.error ? (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
      {translateError(query.error)}
      <Button variant="glass" onClick={() => query.refetch()} type="button">
        {t("knowledge.retry")}
      </Button>
    </div>
  ) : (
    <Skeleton className="h-14 w-full rounded-lg" />
  );
}
