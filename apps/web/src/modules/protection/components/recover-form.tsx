import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { recoverWithCode } from "@/modules/protection/api/protection.api";
import { answerPrompt, holdUnlock } from "@/modules/protection/stores/unlock.store";

export function RecoverForm({ onBack }: { onBack: () => void }) {
  const t = useT();
  const [code, setCode] = useState("");
  const recover = useMutation({
    mutationFn: async (typed: string) => {
      holdUnlock(await recoverWithCode(typed), "methods");
      answerPrompt(true);
    },
    gcTime: 0,
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.trim()) recover.mutate(code);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field
        label={t("protection.unlock.recoveryLabel")}
        hint={t("protection.unlock.recoveryHint")}
        error={recover.isError ? translateError(recover.error) : undefined}
      >
        <Input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          aria-invalid={recover.isError || undefined}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={64}
          className={cn(SENSITIVE_CLASS, "h-11 font-mono sm:h-9")}
        />
      </Field>
      <div className="flex justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack} className="h-11 sm:h-8">
          {t("protection.unlock.back")}
        </Button>
        <Button type="submit" loading={recover.isPending} disabled={!code.trim()} className="h-11 sm:h-8">
          {t("protection.unlock.confirm")}
        </Button>
      </div>
    </form>
  );
}
