import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { translateError, useT } from "@/lib/i18n";
import { clockTime, useCountdown } from "@/lib/use-countdown";
import { unlockWithDevice } from "@/modules/protection/api/device.api";
import { protectionQuery, unlockWithCode } from "@/modules/protection/api/protection.api";
import { AuthenticatorIcon, TouchIdIcon } from "@/modules/protection/constants/protection-icons";
import { isDeviceWaiting, useDeviceWait } from "@/modules/protection/stores/device-wait.store";
import {
  answerPrompt,
  currentPrompt,
  holdUnlock,
  markCodeUsed,
  type UnlockPrompt,
} from "@/modules/protection/stores/unlock.store";
import { CodeInput } from "./code-input";
import { DeviceWaitLabel } from "./device-wait-label";
import { DeviceWaitStatus } from "./device-wait-status";
import { RecoverForm } from "./recover-form";
import { SecretUnlock } from "./secret-unlock";
import { WaitRing } from "./wait-ring";

interface UnlockFormProps {
  title: string;
  prompt: UnlockPrompt;
  hasCode: boolean;
  hasDevice: boolean;
  recoverable: boolean;
  lockedUntil: string | null;
}

const LINK =
  "rounded-md text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 max-sm:min-h-11";

const focusDevice = (node: HTMLButtonElement | null) => node?.focus({ preventScroll: true });

export function UnlockForm({ title, prompt, hasCode, hasDevice, recoverable, lockedUntil }: UnlockFormProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const { seconds, until, total } = useDeviceWait();
  const locked = useCountdown(lockedUntil ? Date.parse(lockedUntil) : 0);
  const [code, setCode] = useState("");
  const [recovering, setRecovering] = useState(false);

  const unlock = useMutation({
    mutationFn: async (typed: string | null) => {
      const unlocked = await (typed === null ? unlockWithDevice() : unlockWithCode(typed));
      if (currentPrompt()?.id !== prompt.id) return false;
      if (!unlocked) return !isDeviceWaiting();
      if (typed !== null) markCodeUsed();
      holdUnlock(unlocked, "full");
      answerPrompt(true);
      return false;
    },
    gcTime: 0,
    onError: () => {
      if (currentPrompt()?.id !== prompt.id) return;
      setCode("");
      void queryClient.invalidateQueries({ queryKey: protectionQuery.queryKey });
    },
  });

  const cancelled = unlock.data === true && seconds === 0;

  if (recovering) return <RecoverForm onBack={() => setRecovering(false)} />;

  const secret = prompt.subject !== null;
  const deviceButton = hasDevice && (
    <Button
      ref={secret ? focusDevice : undefined}
      loading={unlock.isPending && unlock.variables === null}
      disabled={unlock.isPending || seconds > 0}
      onClick={() => unlock.mutate(null)}
      className={
        secret
          ? "h-auto min-h-11 w-full py-2 text-sm tracking-[-0.018em] wrap-anywhere whitespace-normal sm:min-h-10"
          : "h-11 min-w-44 sm:h-8"
      }
    >
      {seconds > 0 ? (
        <>
          <WaitRing key={until} until={until} total={total} size={16} radius={8} />
          <DeviceWaitLabel />
        </>
      ) : (
        <>
          <HugeiconsIcon aria-hidden icon={TouchIdIcon} className={secret ? "size-4.5" : "size-4"} />
          {t(secret ? "protection.unlock.unlockDevice" : "protection.unlock.touchId")}
        </>
      )}
    </Button>
  );
  const codeInput = hasCode && (
    <CodeInput
      value={code}
      label={t("protection.unlock.codeLabel")}
      invalid={unlock.isError && code === ""}
      disabled={unlock.isPending || locked > 0}
      onChange={setCode}
      onComplete={unlock.mutate}
    />
  );
  const feedback = (
    <>
      {hasDevice && <DeviceWaitStatus cancelled={cancelled} />}
      {hasCode && locked > 0 && (
        <p className="text-[13px] text-muted-foreground tabular-nums">
          <span aria-hidden>{t("protection.wait.locked", { time: clockTime(locked) })}</span>
          <span role="status" className="sr-only">
            {t("protection.wait.lockedShort")}
          </span>
        </p>
      )}
      {unlock.isError && locked === 0 && (
        <p role="alert" className="max-w-64 text-[13px] text-pretty text-destructive">
          {translateError(unlock.error)}
        </p>
      )}
    </>
  );

  if (secret)
    return (
      <SecretUnlock
        deviceButton={deviceButton}
        codeInput={codeInput}
        freshCode={prompt.freshCode}
        cancelled={cancelled}
        pending={unlock.isPending}
        onSwitch={() => {
          setCode("");
          unlock.reset();
        }}
      >
        {feedback}
      </SecretUnlock>
    );

  const hint = !hasCode
    ? hasDevice
      ? "protection.unlock.deviceOnly"
      : "protection.unlock.elsewhere"
    : prompt.freshCode
      ? "protection.unlock.freshCode"
      : hasDevice
        ? "protection.unlock.device"
        : "protection.unlock.code";

  return (
    <div className="flex flex-col items-center gap-5 pb-1 text-center">
      {hasCode && !hasDevice ? (
        <HugeiconsIcon icon={AuthenticatorIcon} size={56} className="text-(--tile-purple-from)" />
      ) : (
        <HugeiconsIcon icon={TouchIdIcon} size={56} className="text-(--tile-pink-from)" />
      )}
      <div className="flex flex-col gap-1">
        <p aria-hidden className="text-[15px] font-semibold text-balance wrap-anywhere">
          {title}
        </p>
        <p className="mx-auto max-w-64 text-[13px] text-pretty text-muted-foreground">
          {t(cancelled ? "protection.wait.cancelled" : hint)}
        </p>
      </div>
      {deviceButton}
      {codeInput}
      {feedback}
      {recoverable ? (
        <button type="button" onClick={() => setRecovering(true)} className={LINK}>
          {t("protection.unlock.recovery")}
        </button>
      ) : (
        !prompt.recoverable && (
          <Link to="/settings/security" onClick={() => answerPrompt(false)} className={LINK}>
            {t("protection.unlock.lost")}
          </Link>
        )
      )}
    </div>
  );
}
