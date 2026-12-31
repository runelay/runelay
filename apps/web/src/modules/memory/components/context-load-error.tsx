import { Alert02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { translateError, useT } from "@/lib/i18n";

interface ContextLoadErrorProps {
  title: string;
  error: Error;
  onRetry: () => void;
}

export function ContextLoadError({ title, error, onRetry }: ContextLoadErrorProps) {
  const t = useT();

  return (
    <div role="alert">
      <EmptyState
        icon={Alert02Icon}
        title={title}
        description={translateError(error)}
        action={
          <Button size="sm" variant="glass" className="pointer-coarse:h-11" onClick={onRetry}>
            {t("knowledge.retry")}
          </Button>
        }
      />
    </div>
  );
}
