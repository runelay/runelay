import type { SharePayload } from "@runelay/shared";
import type { ReviewFinding } from "@/modules/shares/utils/review-texts";
import { SharedFiles } from "./shared-files";
import { SharedTextCard } from "./shared-text-card";

interface SharedSkillCardsProps {
  payload: SharePayload<"skill">;
  hidden: ReviewFinding[];
  className: string;
}

export function SharedSkillCards({ payload, hidden, className }: SharedSkillCardsProps) {
  const { description, body, files } = payload;
  return (
    <div className="flex w-full flex-col gap-3">
      <SharedTextCard title="SKILL.md" description={description} text={body} className={className} />
      {files.length > 0 && <SharedFiles files={files} hidden={hidden} className={className} />}
    </div>
  );
}
