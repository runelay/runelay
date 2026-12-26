import { RefreshIcon } from "@hugeicons/core-free-icons";
import type { ProtectionMethodAddedView, TotpSetupView } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { type ClipboardEvent, useState } from "react";
import { CopyButton } from "@/components/ui/action/copy-button";
import { IconAction } from "@/components/ui/action/icon-action";
import { ApiError } from "@/lib/api-client";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { confirmTotp, renewTotp } from "@/modules/protection/api/protection.api";
import { markCodeUsed } from "@/modules/protection/stores/unlock.store";
import { entryName } from "@/modules/protection/utils/authenticator-entry";
import { CodeInput } from "./code-input";
import { QrCode } from "./qr-code";
import { SaveKeyButton } from "./save-key-button";

const ACTION = "rounded-md max-sm:size-11";

const copySelectedKey = (event: ClipboardEvent) => {
  const selected = String(window.getSelection()).replace(/\s/g, "");
  if (!selected) return;
  event.preventDefault();
  event.clipboardData.setData("text/plain", selected);
};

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
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs whitespace-nowrap text-muted-foreground">
            <span className="max-sm:hidden">{t("protection.setup.secret")}</span>
            <span className="sm:hidden">{t("protection.setup.secretShort")}</span>
          </p>
          <div className="flex shrink-0">
            <IconAction
              icon={RefreshIcon}
              label={t("protection.setup.renewKey")}
              spinning={renew.isPending}
              disabled={renew.isPending || confirm.isPending}
              onClick={() => renew.mutate()}
              className={ACTION}
            />
            <CopyButton value={totp.secret} label={t("protection.setup.copySecret")} className={ACTION} />
            <SaveKeyButton entry={entry} secret={totp.secret} className={ACTION} />
          </div>
        </div>
        <code
          onCopy={copySelectedKey}
          className={cn(
            SENSITIVE_CLASS,
            "flex h-11 w-full items-center justify-between rounded-lg bg-foreground/[0.045] px-3 font-mono text-[10px] font-medium whitespace-nowrap select-all min-[360px]:text-xs sm:text-[13px]",
          )}
        >
          {Array.from(totp.secret.matchAll(/.{1,4}/g), ({ 0: group, index }) => (
            <span key={index}>{group}</span>
          ))}
        </code>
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
