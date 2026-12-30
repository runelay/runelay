import { Link } from "@tanstack/react-router";
import { type ReactElement, type ReactNode, useState } from "react";
import { useT } from "@/lib/i18n";
import { answerPrompt } from "@/modules/protection/stores/unlock.store";

interface SecretUnlockProps {
  deviceButton: ReactElement | false;
  codeInput: ReactElement | false;
  freshCode: boolean;
  cancelled: boolean;
  pending: boolean;
  onSwitch: () => void;
  children: ReactNode;
}

const OPTION =
  "inline-flex min-h-11 min-w-0 items-center justify-center rounded-md px-1 text-[13px] font-medium tracking-[-0.01em] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50";

export function SecretUnlock({
  deviceButton,
  codeInput,
  freshCode,
  cancelled,
  pending,
  onSwitch,
  children,
}: SecretUnlockProps) {
  const t = useT();
  const [preferCode, setPreferCode] = useState(false);
  const showingCode = codeInput && (!deviceButton || preferCode);
  const switchMethod = () => {
    onSwitch();
    setPreferCode(!preferCode);
  };

  return (
    <div className="w-full">
      <div className="flex w-full flex-col items-center gap-3 text-[13px] text-muted-foreground">
        {showingCode ? (
          <div className="flex w-full flex-col gap-3 [&>div]:max-w-full">
            <p>{t(freshCode ? "protection.unlock.freshCode" : "protection.unlock.code")}</p>
            {codeInput}
          </div>
        ) : (
          deviceButton || <p role="status">{t("protection.unlock.unavailable")}</p>
        )}
        {cancelled && <p aria-hidden>{t("protection.wait.cancelled")}</p>}
        {children}
      </div>
      <div className="mt-0.5 flex w-full items-center justify-center gap-2.5 leading-5">
        {deviceButton && codeInput && (
          <div className="contents">
            <button type="button" className={OPTION} disabled={pending} onClick={switchMethod}>
              {t(showingCode ? "protection.unlock.touchId" : "protection.unlock.useCode")}
            </button>
            <span aria-hidden className="h-3 w-px shrink-0 bg-muted-foreground/50" />
          </div>
        )}
        <Link to="/settings/security" onClick={() => answerPrompt(false)} className={OPTION}>
          {t("protection.unlock.help")}
        </Link>
      </div>
    </div>
  );
}
