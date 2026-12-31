import type { KnowledgeDetail, MemoryVersionView, MemoryView } from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { beforeDraftLoss } from "@/modules/drafts/stores/draft-loss.store";
import { LibraryRowsSkeleton } from "@/modules/knowledge/library-rows";
import { Notice } from "@/modules/knowledge/notice";
import { VersionDiff } from "@/modules/knowledge/version-diff";
import { VersionList } from "@/modules/knowledge/version-list";
import { memoryQuery, memoryVersionsQuery, updateMemory } from "@/modules/memory/api/memories.api";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";

interface MemoryVersionsProps {
  memory: MemoryView;
  editor?: Pick<KnowledgeDetail, "editorName" | "editedByAgent">;
  canRestore: boolean;
}

export function MemoryVersions({ memory, editor, canRestore }: MemoryVersionsProps) {
  const { slug } = memory;
  const storeMemory = useMemoryCache();
  const queryClient = useQueryClient();
  const query = useQuery(memoryVersionsQuery(slug));

  const restore = useMutation({
    mutationFn: ({ name, description, body }: MemoryVersionView) =>
      updateMemory(slug, { expectedUpdatedAt: memory.updatedAt, name, description, body }),
    onSuccess: (updated) => {
      storeMemory(updated);
      toast(translate("memory.versions.restored"));
    },
    onError: (failure) => {
      toast(translateError(failure), "error");
      if (failure instanceof ApiError && failure.code === "VERSION_CONFLICT") {
        void queryClient.invalidateQueries({ queryKey: memoryQuery(slug).queryKey });
        void queryClient.invalidateQueries({ queryKey: memoryVersionsQuery(slug).queryKey });
      }
    },
  });

  if (query.isPending) return <LibraryRowsSkeleton compact />;
  if (query.isError) return <Notice query={query} />;
  return (
    <VersionList
      current={{
        id: 0,
        at: memory.updatedAt,
        editorName: editor?.editorName,
        editedByAgent: editor?.editedByAgent,
      }}
      past={query.data.map(({ id, createdAt }) => ({ id, at: createdAt }))}
      compare={(id, close) => {
        const past = query.data.find((version) => version.id === id);
        return (
          past && (
            <VersionDiff
              live={memory}
              past={past}
              restoring={restore.isPending}
              onRestore={
                canRestore ? () => beforeDraftLoss(() => restore.mutateAsync(past, { onSuccess: close })) : undefined
              }
            />
          )
        );
      }}
    />
  );
}
