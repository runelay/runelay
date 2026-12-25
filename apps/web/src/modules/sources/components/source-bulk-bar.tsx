import { Link04Icon, SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Visibility } from "@runelay/shared";
import { m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { useBulkSourceActions } from "@/modules/sources/hooks/use-bulk-source-actions";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { LinkContextDialog } from "./link-context-dialog";

interface SourceBulkBarProps {
  names: string[];
  onDone: () => void;
}

export function SourceBulkBar({ names, onDone }: SourceBulkBarProps) {
  const t = useT();
  const { visibility } = useBulkSourceActions();
  const canPrivatize = useCanPrivatize("sources");
  const [linking, setLinking] = useState(false);

  const changeVisibility = (next: Visibility) => {
    visibility.mutate({ names, visibility: next });
    onDone();
  };

  return (
    <m.div
      data-bottom-bar
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98 }}
      transition={UI_SPRING}
      className="sticky bottom-4 z-10 mx-auto flex w-fit max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl bg-popover p-1.5 text-popover-foreground shadow-xl"
    >
      <span className="shrink-0 px-2 text-[13px] font-medium tabular-nums">
        {t.plural("teams.bulk.selected", names.length)}
      </span>
      <Button variant="ghost" size="sm" onClick={() => changeVisibility("shared")}>
        <HugeiconsIcon icon={UserGroupIcon} strokeWidth={1.6} />
        {t("teams.bulk.share")}
      </Button>
      {canPrivatize && (
        <Button variant="ghost" size="sm" onClick={() => changeVisibility("private")}>
          <HugeiconsIcon icon={SquareLock02Icon} strokeWidth={1.6} />
          {t("teams.bulk.makePrivate")}
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={() => setLinking(true)}>
        <HugeiconsIcon icon={Link04Icon} strokeWidth={1.6} />
        {t("teams.bulk.linkContext")}
      </Button>
      <LinkContextDialog names={names} open={linking} onOpenChange={setLinking} onLinked={onDone} />
    </m.div>
  );
}
