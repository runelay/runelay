import type { ProtectionMethodAddedView, TotpSetupView } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { CopyButton } from "@/components/ui/action/copy-button";
import { ApiError } from "@/lib/api-client";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { confirmTotp, renewTotp } from "@/modules/protection/api/protection.api";
import { markCodeUsed } from "@/modules/protection/stores/unlock.store";
import { entryName, keyLines } from "@/modules/protection/utils/authenticator-entry";
import { CodeInput } from "./code-input";
import { QrCode } from "./qr-code";
import { SaveKeyButton } from "./save-key-button";

interface TotpFormProps {
  totp: TotpSetupView;
  onConfirmed: (added: ProtectionMethodAddedView) => void;
}

export function TotpForm({ totp: started, onConfirmed }: TotpFormProps) {
  const t = useT();
  const [totp, setTotp] = useState(started);
  const [code, setCode] = useState("");
  const entry = entryName(totp.uri);
  const confirm = useMutation({
    mutationFn: async (typed: string) => {
      const added = await confirmTotp(typed);
      markCodeUsed();
      onConfirmed(added);
    },
    gcTime: 0,
    onError: () => setCode(""),
  });
  const renew = useMutation({
    mutationFn: async () => {
      setTotp(await renewTotp());
      setCode("");
      confirm.reset();
    },
    gcTime: 0,
    onError: (error) => toast(translateError(error), "error"),
  });

  return (
    <div className="flex flex-col items-center gap-5">
      <QrCode value={totp.uri} label={t("protection.setup.qr")} />
      <div className="flex w-full flex-col gap-1.5">
        <p className="text-xs text-muted-foreground">{t("protection.setup.secret")}</p>
        <div className="flex items-center gap-2 rounded-lg bg-foreground/[0.045] py-1 pr-1 pl-3">
          <code className={cn(SENSITIVE_CLASS, "min-w-0 flex-1 font-mono text-xs leading-5 whitespace-pre")}>
            {keyLines(totp.secret).join("\n")}
          </code>
          <CopyButton value={totp.secret} label={t("protection.setup.copySecret")} />
          <SaveKeyButton entry={entry} secret={totp.secret} />
        </div>
        <Button
          variant="ghost"
          size="sm"
          loading={renew.isPending}
          disabled={confirm.isPending}
          onClick={() => renew.mutate()}
          className="h-11 self-center sm:h-8"
        >
          {t("protection.setup.renewKey")}
        </Button>
      </div>
      <CodeInput
        value={code}
        label={t("protection.unlock.codeLabel")}
        invalid={confirm.isError && code === ""}
        disabled={confirm.isPending || renew.isPending}
        onChange={setCode}
        onComplete={confirm.mutate}
      />
      {confirm.isError && (
        <p role="alert" className="text-center text-[13px] text-pretty text-destructive wrap-anywhere">
          {confirm.error instanceof ApiError && confirm.error.code === "PROTECTION_PROOF_INVALID"
            ? t("protection.setup.wrongCode", { entry })
            : translateError(confirm.error)}
        </p>
      )}
    </div>
  );
}
