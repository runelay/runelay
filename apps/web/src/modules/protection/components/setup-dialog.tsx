import type { ProtectionMethodAddedView, ProtectionTokenView, TotpSetupView } from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Dialog } from "@/components/ui/overlay/dialog";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { deviceStatusQuery, enrollDevice } from "@/modules/protection/api/device.api";
import { protectionQuery, startTotp } from "@/modules/protection/api/protection.api";
import { isDeviceWaiting } from "@/modules/protection/stores/device-wait.store";
import { answerPrompt, forgetUnlock, holdUnlock } from "@/modules/protection/stores/unlock.store";
import { RecoveryCodes } from "./recovery-codes";
import { SetupIdentity } from "./setup-identity";
import { SetupMethodPicker } from "./setup-method-picker";
import { TotpForm } from "./totp-form";

type SetupStep =
  | { name: "identity" }
  | { name: "method"; cancelled: boolean }
  | { name: "totp"; totp: TotpSetupView }
  | { name: "recovery"; codes: string[] };

const START: SetupStep = { name: "identity" };

export function SetupDialog({ open }: { open: boolean }) {
  const t = useT();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<SetupStep>(START);
  const [wasOpen, setWasOpen] = useState(open);
  const { data: protection } = useQuery({ ...protectionQuery, enabled: open });
  const { data: device } = useQuery({ ...deviceStatusQuery, enabled: open });

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setStep(START);
  }

  const showError = (error: Error) => toast(translateError(error), "error");

  const finishMethod = ({ recoveryCodes, unlock }: ProtectionMethodAddedView) => {
    if (unlock) holdUnlock(unlock, "full");
    else forgetUnlock();
    void queryClient.invalidateQueries({ queryKey: ["protection"] });
    if (recoveryCodes) setStep({ name: "recovery", codes: recoveryCodes });
    else answerPrompt(true);
  };

  const totp = useMutation({
    mutationFn: async () => setStep({ name: "totp", totp: await startTotp() }),
    gcTime: 0,
    onError: showError,
  });

  const enroll = useMutation({
    mutationFn: async () => {
      const added = await enrollDevice();
      if (added) finishMethod(added);
      else setStep({ name: "method", cancelled: !isDeviceWaiting() });
    },
    gcTime: 0,
    onError: showError,
  });

  const prove = (token: ProtectionTokenView) => {
    holdUnlock(token, "setup");
    if (device?.supported) setStep({ name: "method", cancelled: false });
    else totp.mutate();
  };

  const close = () => {
    if (step.name === "recovery") return;
    forgetUnlock();
    answerPrompt(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && close()}
      hideClose={step.name === "recovery"}
      title={t(`protection.setup.${step.name}Title`)}
      description={
        step.name === "identity"
          ? protection && t(`protection.setup.${protection.setupProof}`)
          : t(`protection.setup.${step.name}Description`)
      }
      contentClassName="sm:max-w-sm"
    >
      {step.name === "identity" && (
        <SetupIdentity proof={protection?.setupProof} busy={totp.isPending} onProven={prove} />
      )}
      {step.name === "method" && (
        <SetupMethodPicker
          busy={totp.isPending || enroll.isPending}
          cancelled={step.cancelled}
          onDevice={() => enroll.mutate()}
          onTotp={() => totp.mutate()}
        />
      )}
      {step.name === "totp" && <TotpForm totp={step.totp} onConfirmed={finishMethod} />}
      {step.name === "recovery" && <RecoveryCodes codes={step.codes} onSaved={() => answerPrompt(true)} />}
    </Dialog>
  );
}
