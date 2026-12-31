import type { KnowledgeRef } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { LibraryIcon } from "./library-rows";

interface SourceLinkProps extends Pick<KnowledgeRef, "kind" | "slug"> {
  revision?: number | null;
  name?: string | null;
  compact?: boolean;
}

export function SourceLink({ kind, slug, revision, name, compact }: SourceLinkProps) {
  const t = useT();
  return (
    <Link
      to={kind === "memory" ? "/memory/$slug" : "/skills/$slug"}
      params={{ slug }}
      className="inline-flex min-h-11 w-fit max-w-full min-w-0 items-center gap-2 rounded-sm font-medium text-foreground outline-none transition-colors duration-200 [overflow-wrap:anywhere] hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
    >
      <LibraryIcon kind={kind} />
      <span className="min-w-0">{compact ? t(`knowledge.${kind}`) : name || slug}</span>
      {revision != null && (
        <span className="shrink-0 text-xs font-normal text-muted-foreground">
          <span className="sr-only"> · </span>
          {t("knowledge.revision", { revision })}
        </span>
      )}
    </Link>
  );
}
