import { Share08Icon } from "@hugeicons/core-free-icons";
import type { MemoryView } from "@runelay/shared";
import { useState } from "react";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { IconAction } from "@/components/ui/action/icon-action";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { DetailContent } from "@/modules/knowledge/detail-content";
import { DetailEdit } from "@/modules/knowledge/detail-edit";
import { DetailLayout } from "@/modules/knowledge/detail-layout";
import type { DetailTab } from "@/modules/knowledge/detail-tab";
import { SimilarMemories } from "@/modules/knowledge/similar-memories";
import { useDetail } from "@/modules/knowledge/use-detail";
import { ShareContentDialog } from "@/modules/shares/components/share-content-dialog";
import { useCanShare } from "@/modules/shares/hooks/use-can-share";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryEditor } from "./memory-editor";
import { MemoryFacts } from "./memory-facts";
import { MemoryMenu } from "./memory-menu";
import { MemoryVersions } from "./memory-versions";

interface MemoryDetailProps {
  memory: MemoryView;
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
}

export function MemoryDetail({ memory, tab, onTab }: MemoryDetailProps) {
  const t = useT();
  const canPin = useCan("memories.pin");
  const detail = useDetail("memory", memory, memory.pinned && !canPin);
  const { query } = detail;
  const [writing, setWriting] = useState<boolean>();
  const [sharing, setSharing] = useState(false);
  const shareable = useCanShare(detail.canWrite);
  const shown = tab === "versions" ? tab : "content";

  return (
    <DetailLayout
      back={{ to: "/memory", label: t("memory.detail.back") }}
      tile={<GlassTile icon={RailBookIcon} color="gray" size="picker" />}
      title={memory.name}
      description={memory.description}
      actions={
        <div className="contents">
          {shareable && (
            <IconAction
              icon={Share08Icon}
              label={t("shares.action")}
              className="max-sm:size-11"
              onClick={() => setSharing(true)}
            />
          )}
          <MemoryMenu memory={memory} />
        </div>
      }
      tabs={[
        { value: "content", label: t("knowledge.body") },
        { value: "versions", label: t("memory.versions.title") },
      ]}
      tab={shown}
      onTab={onTab}
      action={shown === "content" && <DetailEdit detail={detail} open={!!writing} onOpen={setWriting} />}
      aside={<MemoryFacts memory={memory} detail={detail} />}
    >
      <div role="tabpanel" aria-label={t("knowledge.body")} hidden={shown !== "content"}>
        <DetailContent
          detail={detail}
          body={memory.body}
          open={writing}
          editor={<MemoryEditor memory={memory} onClose={() => setWriting(false)} />}
        >
          {detail.item && !query.isError && <SimilarMemories slug={memory.slug} />}
        </DetailContent>
      </div>
      {shown === "versions" && (
        <div role="tabpanel" aria-label={t("memory.versions.title")}>
          <MemoryVersions memory={memory} editor={query.isError ? undefined : query.data} canRestore={detail.canEdit} />
        </div>
      )}
      {shareable && (
        <ShareContentDialog
          key={memory.slug}
          kind="memory"
          slug={memory.slug}
          name={memory.name}
          linked={memory.links.length - memory.brokenLinks.length}
          open={sharing}
          onOpenChange={setSharing}
        />
      )}
    </DetailLayout>
  );
}
