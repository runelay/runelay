import { CopyButton } from "@/components/ui/action/copy-button";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { Clamped } from "./clamped";
import { ReadableText } from "./readable-text";
import { SharedText } from "./shared-text";

interface SharedTextCardProps {
  title: string;
  description: string;
  text: string;
  className: string;
}

export function SharedTextCard({ title, description, text, className }: SharedTextCardProps) {
  const t = useT();

  return (
    <section aria-label={title} className={cn(SENSITIVE_CLASS, "w-full overflow-hidden rounded-xl", className)}>
      <header className="flex min-h-12 items-center justify-between gap-2 pr-2 pl-4.5">
        <h2 className="text-[13px] font-medium text-muted-foreground">{title}</h2>
        <CopyButton value={text} className="size-11 text-muted-foreground sm:size-8" />
      </header>
      <div className="px-4.5 pt-4 pb-4.5 hairline-t">
        <Clamped>
          {description && (
            <p className="mb-4 text-sm leading-6 whitespace-pre-wrap wrap-anywhere text-muted-foreground">
              <SharedText text={description} />
            </p>
          )}
          {text.trim() ? (
            <ReadableText text={text} />
          ) : (
            <p className="text-sm text-muted-foreground">{t("shares.content.empty")}</p>
          )}
        </Clamped>
      </div>
    </section>
  );
}
