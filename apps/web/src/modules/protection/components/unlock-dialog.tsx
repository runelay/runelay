import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { deviceStatusQuery, NO_DEVICE } from "@/modules/protection/api/device.api";
import { protectionQuery } from "@/modules/protection/api/protection.api";
import { answerPrompt, type UnlockPrompt } from "@/modules/protection/stores/unlock.store";
import { confirmsHere } from "@/modules/protection/utils/confirms-here";
import { UnlockForm } from "./unlock-form";

interface UnlockDialogProps {
  open: boolean;
  prompt: UnlockPrompt;
}

const focusCode = (event: Event) => {
  const input = event.target instanceof HTMLElement && event.target.querySelector("input");
  if (!input) return;
  event.preventDefault();
  input.focus({ preventScroll: true });
};

export function UnlockDialog({ open, prompt }: UnlockDialogProps) {
  const t = useT();
  const title = prompt.subject
    ? t("protection.unlock.revealTitle", { name: prompt.subject })
    : t("protection.unlock.title");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && answerPrompt(false)}
      title={title}
      hideHeader
      onOpenAutoFocus={focusCode}
      contentClassName="sm:max-w-sm"
    >
      <UnlockContent key={prompt.id} title={title} prompt={prompt} />
    </Dialog>
  );
}

function UnlockContent({ title, prompt }: { title: string; prompt: UnlockPrompt }) {
  const t = useT();
  const { data: protection, isError } = useQuery({ ...protectionQuery, staleTime: 0 });
  const { data: device = NO_DEVICE, isPending } = useQuery(deviceStatusQuery);

  if (isError)
    return (
      <p role="alert" className="py-10 text-center text-[13px] text-pretty text-muted-foreground">
        {t("protection.unlock.loadFailed")}
      </p>
    );
  if (!protection || isPending) return <Skeleton className="h-56 rounded-xl" />;

  return (
    <UnlockForm
      title={title}
      prompt={prompt}
      lockedUntil={protection.lockedUntil}
      hasCode={protection.methods.includes("totp")}
      hasDevice={confirmsHere(device, protection.devices)}
      recoverable={prompt.recoverable && protection.recoveryLeft > 0}
    />
  );
}
