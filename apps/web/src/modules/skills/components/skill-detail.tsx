import { Share08Icon } from "@hugeicons/core-free-icons";
import type { SkillView } from "@runelay/shared";
import { useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { MonogramTile } from "@/components/ui/display/monogram-tile";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { DetailContent } from "@/modules/knowledge/detail-content";
import { DetailEdit } from "@/modules/knowledge/detail-edit";
import { DetailLayout } from "@/modules/knowledge/detail-layout";
import { DetailMenu } from "@/modules/knowledge/detail-menu";
import type { DetailTab } from "@/modules/knowledge/detail-tab";
import { Notice } from "@/modules/knowledge/notice";
import { SkillVersions } from "@/modules/knowledge/skill-versions";
import { TriggerTest } from "@/modules/knowledge/trigger-test";
import { useDetail } from "@/modules/knowledge/use-detail";
import { ShareContentDialog } from "@/modules/shares/components/share-content-dialog";
import { useCanShare } from "@/modules/shares/hooks/use-can-share";
import { useSkillToggle } from "@/modules/skills/hooks/use-skill-toggle";
import { SkillEditor } from "./skill-editor";
import { SkillFacts } from "./skill-facts";
import { SkillFiles } from "./skill-files";

interface SkillDetailProps {
  skill: SkillView;
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
}

export function SkillDetail({ skill, tab, onTab }: SkillDetailProps) {
  const t = useT();
  const detail = useDetail("skill", skill);
  const { query, item } = detail;
  const [writing, setWriting] = useState<boolean>();
  const [sharing, setSharing] = useState(false);
  const shareable = useCanShare(detail.canWrite);
  const toggle = useSkillToggle(skill.slug, skill.name);
  const tabs = [
    { value: "content" as const, label: t("knowledge.body") },
    { value: "versions" as const, label: t("memory.versions.title") },
    { value: "test" as const, label: t("knowledge.testTab") },
  ];
  const shown = tabs.find(({ value }) => value === tab)?.value ?? "content";

  return (
    <DetailLayout
      back={{ to: "/skills", label: t("skills.detail.back") }}
      tile={<MonogramTile label={skill.name} />}
      title={skill.name}
      description={skill.description}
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
          <DetailMenu slug={skill.slug} />
          <Switch
            checked={skill.enabled}
            disabled={toggle.isPending}
            label={t(skill.enabled ? "skills.detail.disable" : "skills.detail.enable", { name: skill.name })}
            onCheckedChange={(next) => toggle.mutate(next)}
            className="ml-1"
          />
        </div>
      }
      tabs={tabs}
      tab={shown}
      onTab={onTab}
      action={shown === "content" && <DetailEdit detail={detail} open={!!writing} onOpen={setWriting} />}
      aside={<SkillFacts skill={skill} detail={detail} />}
    >
      <div role="tabpanel" aria-label={t("knowledge.body")} hidden={shown !== "content"}>
        <DetailContent
          detail={detail}
          body={skill.body}
          open={writing}
          editor={<SkillEditor skill={skill} onClose={() => setWriting(false)} />}
        >
          <SkillFiles slug={skill.slug} files={skill.files} />
        </DetailContent>
      </div>
      {shown !== "content" && (query.isError || query.isPending) && <Notice query={query} />}
      {shown === "versions" && query.data && !query.isError && (
        <div role="tabpanel" aria-label={t("memory.versions.title")}>
          <SkillVersions detail={query.data} updatedAt={skill.updatedAt} canRestore={detail.canEdit} />
        </div>
      )}
      {item && (
        <div role="tabpanel" aria-label={t("knowledge.testTab")} hidden={shown !== "test"}>
          <TriggerTest key={item.id} item={item} enabled={skill.enabled} />
        </div>
      )}
      {shareable && (
        <ShareContentDialog
          key={skill.slug}
          kind="skill"
          slug={skill.slug}
          name={skill.name}
          open={sharing}
          onOpenChange={setSharing}
        />
      )}
    </DetailLayout>
  );
}
