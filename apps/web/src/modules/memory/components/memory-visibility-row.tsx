import type { MemoryView, Visibility } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { memoryQuery, updateMemory } from "@/modules/memory/api/memories.api";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";
import { VisibilityRow } from "@/modules/teams/components/visibility-row";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";

interface MemoryVisibilityRowProps {
  memory: MemoryView;
}

export function MemoryVisibilityRow({ memory }: MemoryVisibilityRowProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const storeMemory = useMemoryCache();
  const canPrivatize = useCanPrivatize("memories");
  const rowRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const detailKey = memoryQuery(memory.slug).queryKey;

  const change = useMutation({
    mutationFn: (visibility: Visibility) => updateMemory(memory.slug, { visibility }),
    onMutate: (visibility) => {
      const previous = queryClient.getQueryData(detailKey);
      if (previous) queryClient.setQueryData(detailKey, { ...previous, visibility });
      return previous;
    },
    onSuccess: (updated) => {
      storeMemory(updated);
      toast(
        translate(
          updated.visibility === "private" ? "teams.visibility.changedPrivate" : "teams.visibility.changedShared",
        ),
      );
    },
    onError: (error, _visibility, previous) => {
      if (previous) queryClient.setQueryData(detailKey, previous);
      toast(translateError(error), "error");
    },
  });

  const choose = (next: Visibility) => {
    if (next === "shared" && !canPrivatize) {
      setConfirming(true);
      return;
    }
    change.mutate(next);
  };

  return (
    <div ref={rowRef}>
      <VisibilityRow area="memories" value={memory.visibility} onChange={choose} inline />
      <ConfirmPopover
        open={confirming}
        onOpenChange={setConfirming}
        anchorRef={rowRef}
        title={t("memory.share.title", { name: memory.name })}
        description={t("memory.share.description")}
        confirmLabel={t("memory.share.confirm")}
        onConfirm={() => change.mutate("shared")}
      />
    </div>
  );
}
