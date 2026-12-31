import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { ReadableText } from "@/modules/shares/components/readable-text";
import { ProposalEditor } from "./proposal-editor";
import type { Detail } from "./use-detail";

interface DetailContentProps {
  detail: Detail;
  body: string;
  open?: boolean;
  editor: ReactNode;
  children?: ReactNode;
}

export function DetailContent({ detail, body, open, editor, children }: DetailContentProps) {
  const t = useT();
  const { item, canEdit, canPropose } = detail;
  const reading = !open || !(canEdit || canPropose);

  return (
    <div className="flex min-w-0 flex-col gap-8">
      {open && canEdit && editor}
      {open !== undefined && canPropose && item && (
        <div hidden={!open} className="min-w-0 text-[13px]">
          <p className="text-muted-foreground">{t("knowledge.reviewHint")}</p>
          {item.kind === "skill" && <p className="mt-1 text-muted-foreground">{t("knowledge.requiresHint")}</p>}
          <ProposalEditor key={`${item.id}:${item.revision}`} item={item} initialBody={body} />
        </div>
      )}
      {reading &&
        (body.trim() ? (
          <ReadableText text={body} />
        ) : (
          <p className="text-[13px] text-muted-foreground">{t("skills.body.empty")}</p>
        ))}
      {reading && children}
    </div>
  );
}
