import type { ProtectionMethodAddedView, TotpSetupView } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { CopyButton } from "@/components/ui/action/copy-button";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { confirmTotp } from "@/modules/protection/api/protection.api";
import { markCodeUsed } from "@/modules/protection/stores/unlock.store";
import { CodeInput } from "./code-input";
import { QrCode } from "./qr-code";
import { SaveKeyButton } from "./save-key-button";

interface TotpFormProps {
  totp: TotpSetupView;
  onConfirmed: (added: ProtectionMethodAddedView) => void;
}

export function TotpForm({ totp, onConfirmed }: TotpFormProps) {
  const t = useT();
  const [code, setCode] = useState("");
  const confirm = useMutation({
    mutationFn: async (typed: string) => {
      const added = await confirmTotp(typed);
      markCodeUsed();
      onConfirmed(added);
    },
    gcTime: 0,
    onError: () => setCode(""),
  });

  return (
    <div className="flex flex-col items-center gap-5">
      <QrCode value={totp.uri} label={t("protection.setup.qr")} />
      <div className="flex w-full flex-col gap-1.5">
        <p className="text-xs text-muted-foreground">{t("protection.setup.secret")}</p>
        <div className="flex items-center gap-2 rounded-lg bg-foreground/[0.045] py-1 pr-1 pl-3">
          <code className={cn(SENSITIVE_CLASS, "min-w-0 flex-1 font-mono text-xs leading-5 wrap-anywhere")}>
            {totp.secret.match(/.{1,4}/g)?.join(" ")}
          </code>
          <CopyButton value={totp.secret} label={t("protection.setup.copySecret")} />
          <SaveKeyButton secret={totp.secret} />
        </div>
      </div>
      <CodeInput
        value={code}
        label={t("protection.unlock.codeLabel")}
        invalid={confirm.isError && code === ""}
        disabled={confirm.isPending}
        onChange={setCode}
        onComplete={confirm.mutate}
      />
      {confirm.isError && (
        <p role="alert" className="text-center text-[13px] text-pretty text-destructive">
          {translateError(confirm.error)}
        </p>
      )}
    </div>
  );
}
