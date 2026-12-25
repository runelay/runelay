import type { ShareKind } from "@runelay/shared";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";

interface ImportLinkFormProps {
  id: string;
  value: string;
  error: string | null;
  foundKind: ShareKind | null;
  onChange: (value: string) => void;
  onPaste: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onOpenHome: (kind: ShareKind) => void;
}

export function ImportLinkForm({
  id,
  value,
  error,
  foundKind,
  onChange,
  onPaste,
  onSubmit,
  onOpenHome,
}: ImportLinkFormProps) {
  const t = useT();

  return (
    <form id={id} onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field label={t("shares.link")} error={error ?? undefined}>
        <Input
          value={value}
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="url"
          placeholder={t("shares.import.placeholder")}
          aria-invalid={Boolean(error) || undefined}
          className={cn(SENSITIVE_CLASS, "h-11 rounded-lg sm:h-10")}
          onChange={(event) => onChange(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text").trim();
            if (value || !pasted) return;
            event.preventDefault();
            onChange(pasted);
            onPaste(pasted);
          }}
        />
      </Field>
      {foundKind && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foreground/[0.04] py-2 pr-2 pl-3.5 text-[13px]"
        >
          <span className="min-w-0">{t(`shares.import.wrongKind.${foundKind}`)}</span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenHome(foundKind)}
            className="h-11 bg-foreground/[0.07] text-foreground sm:h-8"
          >
            {t(`shares.import.goTo.${foundKind}`)}
          </Button>
        </div>
      )}
    </form>
  );
}
