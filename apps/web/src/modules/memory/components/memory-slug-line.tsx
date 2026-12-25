import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { type KeyboardEvent, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { memorySlug } from "@/modules/memory/utils/memory-slug";

interface MemorySlugLineProps {
  slug: string;
  named: boolean;
  error?: string;
  onChange: (slug: string | null) => void;
}

export function MemorySlugLine({ slug, named, error, onChange }: MemorySlugLineProps) {
  const t = useT();
  const [typed, setTyped] = useState<string | null>(null);

  const finish = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.currentTarget.blur();
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex h-8 min-w-0 items-center gap-1 text-xs text-muted-foreground">
        {typed !== null ? (
          <Input
            value={typed}
            autoFocus
            autoCapitalize="none"
            spellCheck={false}
            maxLength={120}
            aria-label={t("memory.fields.slug")}
            aria-invalid={Boolean(error) || undefined}
            placeholder={slug}
            className="h-8 font-mono md:text-xs"
            onChange={(event) => {
              setTyped(event.target.value);
              onChange(memorySlug(event.target.value) || null);
            }}
            onKeyDown={finish}
            onBlur={() => setTyped(null)}
          />
        ) : named ? (
          <div className="contents">
            <span className="truncate font-mono">{`[[${slug}]]`}</span>
            <IconAction
              type="button"
              icon={PencilEdit02Icon}
              label={t("memory.create.editSlug")}
              onClick={() => setTyped(slug)}
              className="-my-1.5 size-11 text-muted-foreground sm:my-0 sm:size-7"
            />
          </div>
        ) : (
          <span className="truncate">{t("memory.fields.slugHint")}</span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
