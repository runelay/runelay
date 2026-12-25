import { changePasswordSchema, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { ApiError } from "@/lib/api-client";
import { translate, translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { toast } from "@/lib/toast";
import { clockTime, useCountdown } from "@/lib/use-countdown";
import { cn } from "@/lib/utils";
import { accountSessionsQuery, changePassword } from "@/modules/protection/api/protection.api";

const INPUT = cn(SENSITIVE_CLASS, "h-11 sm:h-9");
const SILENT_CODES = ["LOGIN_LOCKED", "UNLOCK_REQUIRED"];

export function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const t = useT();
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [lockedUntil, setLockedUntil] = useState(0);
  const locked = useCountdown(lockedUntil);
  const input = changePasswordSchema.safeParse({ currentPassword, newPassword });

  const change = useMutation({
    mutationFn: changePassword,
    gcTime: 0,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: accountSessionsQuery.queryKey });
      toast(translate("protection.password.done"));
      onChanged();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "LOGIN_LOCKED")
        setLockedUntil(Date.now() + error.retryAfter * 1_000);
    },
  });

  const code = change.error instanceof ApiError ? change.error.code : undefined;
  const incorrect = code === "PASSWORD_INCORRECT";
  const failed = change.isError && !incorrect && !(code && SILENT_CODES.includes(code));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (input.success && locked === 0) change.mutate(input.data);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field
        label={t("protection.password.current")}
        error={incorrect && change.error ? translateError(change.error) : undefined}
      >
        <Input
          type="password"
          value={currentPassword}
          onChange={(event) => {
            setCurrentPassword(event.target.value);
            if (incorrect) change.reset();
          }}
          autoComplete="current-password"
          maxLength={PASSWORD_MAX_LENGTH}
          aria-invalid={incorrect || undefined}
          autoFocus
          className={INPUT}
        />
      </Field>
      <Field label={t("protection.password.next")} hint={t("auth.fields.passwordHint")}>
        <Input
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          className={INPUT}
        />
      </Field>
      {locked > 0 && (
        <p className="text-[13px] text-muted-foreground tabular-nums">
          <span aria-hidden>{t("protection.wait.locked", { time: clockTime(locked) })}</span>
          <span role="status" className="sr-only">
            {t("protection.wait.lockedShort")}
          </span>
        </p>
      )}
      {failed && (
        <p role="alert" className="text-[13px] text-pretty text-destructive">
          {translateError(change.error)}
        </p>
      )}
      <Button
        type="submit"
        loading={change.isPending}
        disabled={!input.success || locked > 0}
        className="ml-auto h-11 sm:h-8"
      >
        {t("protection.password.action")}
      </Button>
    </form>
  );
}
