import type { ProtectionTokenView, SetupProof, SetupProofInput } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { proveIdentity, sendSetupCode } from "@/modules/protection/api/protection.api";

interface SetupIdentityProps {
  proof?: SetupProof;
  busy: boolean;
  onProven: (token: ProtectionTokenView) => void;
}

export function SetupIdentity({ proof, busy, onProven }: SetupIdentityProps) {
  const t = useT();
  const [value, setValue] = useState("");
  const send = useMutation({ mutationFn: sendSetupCode, gcTime: 0 });
  const prove = useMutation({
    mutationFn: async (input: SetupProofInput) => onProven(await proveIdentity(input)),
    gcTime: 0,
  });
  const byPassword = proof === "password";
  const error = prove.error ?? send.error;

  if (!proof) return <Skeleton className="h-28 rounded-xl" />;

  if (!byPassword && !send.isSuccess)
    return (
      <div className="flex flex-col items-start gap-3">
        <Button loading={send.isPending} onClick={() => send.mutate()} className="h-11 sm:h-8">
          {t(proof === "email" ? "protection.setup.send" : "protection.setup.show")}
        </Button>
        {send.isError && (
          <p role="alert" className="text-xs text-destructive">
            {translateError(send.error)}
          </p>
        )}
      </div>
    );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (value) prove.mutate(byPassword ? { password: value } : { code: value });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field
        label={t(byPassword ? "protection.setup.passwordLabel" : "protection.setup.codeLabel")}
        hint={byPassword ? undefined : t("protection.setup.codeSent")}
        error={error ? translateError(error) : undefined}
      >
        <Input
          key={proof}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          type={byPassword ? "password" : "text"}
          autoComplete={byPassword ? "current-password" : "one-time-code"}
          inputMode={byPassword ? undefined : "numeric"}
          maxLength={byPassword ? 128 : 12}
          aria-invalid={prove.isError || undefined}
          autoFocus
          className={cn(SENSITIVE_CLASS, "h-11 sm:h-9")}
        />
      </Field>
      <div className="flex justify-between gap-2">
        {!byPassword && (
          <Button
            type="button"
            variant="ghost"
            loading={send.isPending}
            onClick={() => send.mutate()}
            className="h-11 sm:h-8"
          >
            {t("protection.setup.resend")}
          </Button>
        )}
        <Button type="submit" loading={prove.isPending || busy} disabled={!value} className="ml-auto h-11 sm:h-8">
          {t("protection.setup.next")}
        </Button>
      </div>
    </form>
  );
}
