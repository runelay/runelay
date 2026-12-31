import type { SkillFileView } from "@runelay/shared";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { LazyDetails } from "./lazy-details";
import { UnifiedDiff } from "./proposal-comparison";

const fields = ["name", "description", "body"] as const;
const labels = {
  name: "knowledge.name",
  description: "memory.fields.description",
  body: "knowledge.body",
} as const;

interface Content {
  name: string;
  description: string;
  body: string;
  files?: SkillFileView[];
}

const contentsOf = ({ files = [] }: Content) => new Map(files.map(({ path, content }) => [path, content]));

interface VersionDiffProps {
  live: Content;
  past: Content;
  restoring: boolean;
  onRestore?: () => void;
}

export function VersionDiff({ live, past, restoring, onRestore }: VersionDiffProps) {
  const t = useT();
  const before = contentsOf(live);
  const after = contentsOf(past);
  const changed = fields.filter((field) => live[field] !== past[field]);
  const paths = [...new Set([...before.keys(), ...after.keys()])]
    .filter((path) => before.get(path) !== after.get(path))
    .sort();
  if (!changed.length && !paths.length) return <p role="status">{t("knowledge.sameVersion")}</p>;

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 basis-48 text-pretty text-muted-foreground">{t("knowledge.versionHint")}</p>
        {onRestore && (
          <Button type="button" size="sm" className="max-sm:h-11" loading={restoring} onClick={onRestore}>
            {t("knowledge.restore")}
          </Button>
        )}
      </div>
      <div className="min-w-0 overflow-hidden rounded-lg bg-muted/50 leading-5">
        {changed.map((field) => (
          <section key={field}>
            <h3 className="px-3 py-1 text-xs font-medium text-muted-foreground">{t(labels[field])}</h3>
            <UnifiedDiff before={live[field]} after={past[field]} />
          </section>
        ))}
        {paths.map((path) => (
          <LazyDetails key={path} summary={path} className="px-3 font-mono text-xs">
            <UnifiedDiff before={before.get(path) ?? null} after={after.get(path) ?? null} />
          </LazyDetails>
        ))}
      </div>
    </div>
  );
}
