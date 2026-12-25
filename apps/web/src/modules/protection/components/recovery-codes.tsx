import { Copy01Icon, Download01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { translateError, useT } from "@/lib/i18n";
import { saveTextFile } from "@/lib/save-text-file";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface RecoveryCodesProps {
  codes: string[];
  onSaved: () => void;
}

export function RecoveryCodes({ codes, onSaved }: RecoveryCodesProps) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const text = `${t("protection.setup.fileTitle")}\n${window.location.origin}\n\n${codes.join("\n")}\n`;

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      (error) => toast(translateError(error), "error"),
    );

  return (
    <div className="flex flex-col gap-4">
      <ol
        className={cn(
          SENSITIVE_CLASS,
          "flex flex-col gap-1 rounded-xl bg-foreground/[0.045] px-3.5 py-3 font-mono text-[11.5px] leading-5",
        )}
      >
        {codes.map((code) => (
          <li key={code} className="wrap-anywhere">
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={copy} className="h-11 bg-foreground/[0.06] sm:h-8">
          <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={16} strokeWidth={1.6} />
          {t(copied ? "common.actions.copied" : "protection.setup.copyAll")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => saveTextFile(t("protection.setup.recoveryFile"), text)}
          className="h-11 bg-foreground/[0.06] sm:h-8"
        >
          <HugeiconsIcon icon={Download01Icon} size={16} strokeWidth={1.6} />
          {t("protection.setup.download")}
        </Button>
        <Button onClick={onSaved} className="ml-auto h-11 sm:h-8">
          {t("protection.setup.saved")}
        </Button>
      </div>
    </div>
  );
}
