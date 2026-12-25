import type { SkillFileInput } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import type { ReviewFinding } from "@/modules/shares/utils/review-texts";
import { SharedFileRow } from "./shared-file-row";

const FILES_SHOWN = 8;

interface SharedFilesProps {
  files: SkillFileInput[];
  hidden: ReviewFinding[];
  className: string;
}

export function SharedFiles({ files, hidden, className }: SharedFilesProps) {
  const t = useT();
  const [all, setAll] = useState(files.length <= FILES_SHOWN + 1);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const marked = new Set(hidden.map(({ source }) => source));
  const rows = all ? files : files.slice(0, FILES_SHOWN);

  return (
    <section
      aria-label={t("shares.content.files")}
      className={cn(SENSITIVE_CLASS, "w-full overflow-hidden rounded-xl", className)}
    >
      <header className="flex min-h-12 items-center justify-between gap-2 px-4.5 text-[13px] text-muted-foreground">
        <h2 className="font-medium">{t("shares.content.files")}</h2>
        <span className="tabular-nums">{files.length}</span>
      </header>
      <ul className="[&>*]:hairline-t">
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
      {!all && (
        <div className="p-2 hairline-t">
          <Button variant="ghost" onClick={() => setAll(true)} className="h-11 w-full text-foreground sm:h-9">
            {t("shares.content.allFiles", { count: files.length })}
          </Button>
        </div>
      )}
    </section>
  );
}
