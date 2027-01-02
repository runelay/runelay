import type { SkillView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { FolderFact } from "@/modules/knowledge/folder-fact";
import { useMoveSkills } from "@/modules/skills/hooks/use-move-skills";

interface SkillFolderRowProps {
  skill: SkillView;
  editable: boolean;
}

export function SkillFolderRow({ skill, editable }: SkillFolderRowProps) {
  const t = useT();
  const move = useMoveSkills();

  return (
    <FolderFact
      folderId={skill.folderId}
      hint={t("skills.folders.rowDescription")}
      editable={editable}
      onChange={(folderId) => move.mutate({ slugs: [skill.slug], folderId })}
    />
  );
}
