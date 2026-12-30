import { LockIcon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { GlassTile } from "@/components/ui/display/glass-tile";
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
  const secret = prompt.subject !== null;
  const title = prompt.subject
    ? t("protection.unlock.revealTitle", { name: prompt.subject })
    : t("protection.unlock.title");
  const content = <UnlockContent key={prompt.id} title={title} prompt={prompt} />;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && answerPrompt(false)}
      title={secret ? t("protection.unlock.locked") : title}
      description={secret ? title : undefined}
      hideHeader
      onOpenAutoFocus={focusCode}
      overlayClassName={secret ? "bg-background opacity-100! backdrop-blur-none" : undefined}
      contentClassName={
        secret
          ? "inset-x-0 top-1/2 bottom-auto -translate-y-1/2 gap-2 border-0 bg-transparent shadow-none sm:max-w-sm"
          : "sm:max-w-sm"
      }
      bodyClassName={secret ? "px-4 pb-11" : undefined}
    >
      {secret ? (
        <div className="mx-auto flex w-full max-w-[296px] shrink-0 flex-col items-center text-center wrap-anywhere">
          <div className="[&>span]:size-[54px]">
            <GlassTile icon={LockIcon} color="blue" size="lg" />
          </div>
          <h2 className="mt-[15px] text-[19px] leading-6 font-semibold tracking-[-0.035em]">
            {t("protection.unlock.locked")}
          </h2>
          <p aria-hidden className="mt-1 mb-5 text-[13px] leading-5 text-muted-foreground">
            {title}
          </p>
          {content}
        </div>
      ) : (
        content
      )}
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
  if (!protection || isPending)
    return prompt.subject !== null ? (
      <Skeleton aria-busy className="mb-11 h-11 w-full rounded-lg" />
    ) : (
      <Skeleton className="h-56 rounded-xl" />
    );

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
