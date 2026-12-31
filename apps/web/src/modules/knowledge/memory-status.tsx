import {
  Archive02Icon,
  ArrowDataTransferHorizontalIcon,
  ArrowDown01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeItem, MemoryView } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { usePersonName } from "./api";
import { DateFact } from "./date-fact";
import { Decision } from "./decision";
import { DetailFact, FACT_ACTION } from "./detail-fact";
import { INK } from "./ink";
import { SourceLink } from "./source-link";

const LOOKS = {
  current: { icon: CheckmarkCircle02Icon, ink: INK.success },
  review: { icon: Clock01Icon, ink: INK.warning },
  expired: { icon: Clock01Icon, ink: INK.warning },
  superseded: { icon: ArrowDataTransferHorizontalIcon, ink: "text-muted-foreground" },
  archived: { icon: Archive02Icon, ink: "text-muted-foreground" },
};

interface MemoryStatusProps {
  item: KnowledgeItem;
  memory: MemoryView;
  canDecide: boolean;
  reviewed: boolean;
}

export function MemoryStatus({ item, memory, canDecide, reviewed }: MemoryStatusProps) {
  const t = useT();
  const [deciding, setDeciding] = useState(false);
  const author = usePersonName(item.confirmedBy);
  const { icon, ink } = LOOKS[item.status];
  const status = (
    <span className="flex min-w-0 items-center gap-1.5">
      <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} aria-hidden className={cn("mx-0.5 shrink-0", ink)} />
      <span className="min-w-0 truncate">{t(`knowledge.${item.status}`)}</span>
    </span>
  );

  return (
    <div className="contents">
      <DetailFact label={t("knowledge.state")}>
        {canDecide ? (
          <Button type="button" variant="ghost" size="sm" className={FACT_ACTION} onClick={() => setDeciding(true)}>
            {status}
            <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.6} aria-hidden />
          </Button>
        ) : (
          status
        )}
        <Dialog
          open={deciding}
          onOpenChange={setDeciding}
          title={t("knowledge.decision")}
          description={item.name}
          contentClassName="sm:max-w-xl"
        >
          <Decision
            key={`${item.id}:${item.revision}`}
            item={item}
            memory={memory}
            reviewed={reviewed}
            onSaved={() => setDeciding(false)}
          />
        </Dialog>
      </DetailFact>
      {item.confirmedAt && (
        <DateFact
          label={t("knowledge.confirmedOn")}
          at={item.confirmedAt}
          note={author && t("knowledge.by", { author })}
        />
      )}
      {item.validUntil && <DateFact label={t("knowledge.until")} at={item.validUntil} />}
      {item.successorSlug && (
        <DetailFact label={t("knowledge.replacedBy")}>
          <SourceLink kind="memory" slug={item.successorSlug} />
        </DetailFact>
      )}
      {item.exceptionSlug && (
        <DetailFact label={t("knowledge.exceptionFor")}>
          <SourceLink kind="memory" slug={item.exceptionSlug} />
        </DetailFact>
      )}
      {item.rationale && (
        <DetailFact label={t("knowledge.motive")}>
          <span className="line-clamp-4 py-1 text-pretty wrap-anywhere" title={item.rationale}>
            {item.rationale}
          </span>
        </DetailFact>
      )}
    </div>
  );
}
