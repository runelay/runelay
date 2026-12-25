import { Link04Icon, SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import type { Visibility } from "@runelay/shared";
import { useState } from "react";
import { BulkAction } from "@/components/ui/action/bulk-action";
import { BulkBar } from "@/components/ui/action/bulk-bar";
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
    <BulkBar count={t.plural("teams.bulk.selected", names.length)}>
      <BulkAction icon={UserGroupIcon} label={t("teams.bulk.share")} onClick={() => changeVisibility("shared")} />
      {canPrivatize && (
        <BulkAction
          icon={SquareLock02Icon}
          label={t("teams.bulk.makePrivate")}
          onClick={() => changeVisibility("private")}
        />
      )}
      <BulkAction icon={Link04Icon} label={t("teams.bulk.linkContext")} onClick={() => setLinking(true)} />
      <LinkContextDialog names={names} open={linking} onOpenChange={setLinking} onLinked={onDone} />
    </BulkBar>
  );
}
