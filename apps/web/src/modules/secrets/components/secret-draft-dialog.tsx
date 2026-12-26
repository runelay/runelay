import { useT } from "@/lib/i18n";
import { DraftGuardDialog } from "@/modules/drafts/components/draft-guard-dialog";
import type { DraftGuard } from "@/modules/drafts/hooks/use-draft-guard";

interface SecretDraftDialogProps {
  guard: DraftGuard;
}

export function SecretDraftDialog({ guard }: SecretDraftDialogProps) {
  const t = useT();

  return (
    <DraftGuardDialog
      guard={guard}
      title={t("secrets.draft.title")}
      description={t("secrets.draft.description")}
      keepLabel={t("secrets.draft.keep")}
      discardLabel={t("secrets.draft.discard")}
    />
  );
}
