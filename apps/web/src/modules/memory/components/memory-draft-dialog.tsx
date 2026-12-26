import { useT } from "@/lib/i18n";
import { DraftGuardDialog } from "@/modules/drafts/components/draft-guard-dialog";
import type { DraftGuard } from "@/modules/drafts/hooks/use-draft-guard";

interface MemoryDraftDialogProps {
  guard: DraftGuard;
}

export function MemoryDraftDialog({ guard }: MemoryDraftDialogProps) {
  const t = useT();

  return (
    <DraftGuardDialog
      guard={guard}
      title={t("memory.draft.title")}
      description={t("memory.draft.description")}
      keepLabel={t("memory.draft.keep")}
      discardLabel={t("memory.draft.discard")}
    />
  );
}
