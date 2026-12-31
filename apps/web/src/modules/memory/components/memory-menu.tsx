import { HistoryIcon } from "@hugeicons/core-free-icons";
import type { MemoryView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { knowledgeCounts } from "@/modules/knowledge/api";
import { DetailMenu } from "@/modules/knowledge/detail-menu";
import { deleteMemory, memoryQuery } from "@/modules/memory/api/memories.api";
import { useCan } from "@/modules/teams/hooks/use-can";

interface MemoryMenuProps {
  memory: MemoryView;
}

export function MemoryMenu({ memory }: MemoryMenuProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const canDelete = useCan("memories.delete");
  const citations =
    memory.backlinkCount === 0
      ? t("memory.delete.noCitations")
      : t.plural("memory.delete.citations", memory.backlinkCount);

  const remove = useMutation({
    mutationFn: () => deleteMemory(memory.slug),
    onSuccess: () => {
      navigate({ to: "/memory", ignoreBlocker: true });
      queryClient.removeQueries({ queryKey: memoryQuery(memory.slug).queryKey });
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      queryClient.invalidateQueries({ queryKey: knowledgeCounts.queryKey });
      toast(translate("memory.delete.removed", { name: memory.name }));
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  return (
    <DetailMenu
      slug={memory.slug}
      remove={
        canDelete
          ? {
              label: t("memory.delete.label"),
              title: t("memory.delete.title", { name: memory.name }),
              description: t("memory.delete.description", { citations }),
              run: () => remove.mutateAsync(),
            }
          : undefined
      }
    >
      <DropdownMenuItem
        icon={HistoryIcon}
        onSelect={() => void navigate({ to: "/usage", search: { groupBy: "memory", memory: memory.slug } })}
      >
        {t("knowledge.seeHistory")}
      </DropdownMenuItem>
    </DetailMenu>
  );
}
