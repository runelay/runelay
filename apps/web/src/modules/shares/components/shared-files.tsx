import type { SkillFileInput } from "@runelay/shared";
import { useId, useState } from "react";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import type { ReviewFinding } from "@/modules/shares/utils/review-texts";
import { SharedFileRow } from "./shared-file-row";
import { ShowMoreButton } from "./show-more-button";

const FILES_SHOWN = 8;

interface SharedFilesProps {
  files: SkillFileInput[];
  hidden: ReviewFinding[];
  className: string;
}

export function SharedFiles({ files, hidden, className }: SharedFilesProps) {
  const t = useT();
  const listId = useId();
  const [all, setAll] = useState(false);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const marked = new Set(hidden.map(({ source }) => source));
  const long = files.length > FILES_SHOWN + 1;
  const rows = all || !long ? files : files.slice(0, FILES_SHOWN);

  return (
    <section
      aria-label={t("shares.content.files")}
      className={cn(SENSITIVE_CLASS, "w-full overflow-hidden rounded-xl", className)}
    >
      <header className="flex min-h-12 items-center justify-between gap-2 px-4.5 text-[13px] text-muted-foreground">
        <h2 className="font-medium">{t("shares.content.files")}</h2>
        <span className="tabular-nums">{files.length}</span>
      </header>
      <ul id={listId} className="[&>*]:hairline-t">
        {rows.map(({ path, content }) => (
          <li key={path}>
            <SharedFileRow
              path={path}
              content={content}
              marked={marked.has(path)}
              open={openPath === path}
              onToggle={() => setOpenPath(openPath === path ? null : path)}
            />
          </li>
        ))}
      </ul>
      {long && (
        <div className="p-2 hairline-t">
          <ShowMoreButton
            expanded={all}
            controls={listId}
            moreLabel={t("shares.content.allFiles", { count: files.length })}
            onChange={setAll}
          />
        </div>
      )}
    </section>
  );
}
