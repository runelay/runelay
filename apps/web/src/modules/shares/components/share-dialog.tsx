import { DEFAULT_SHARE_VALIDITY, type SharePayload, type ShareValidity } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { type ReactNode, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { protectionQuery } from "@/modules/protection/api/protection.api";
import type { ShareTarget } from "@/modules/shares/api/shares.api";
import { useCreateShare } from "@/modules/shares/hooks/use-create-share";
import { isLocalHost } from "@/modules/shares/utils/is-local-host";
import { ShareLinks } from "./share-links";
import { ShareOptions } from "./share-options";
import { ShareProtectionOffer } from "./share-protection-offer";
import { ShareReady } from "./share-ready";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: ShareTarget;
  tile: ReactNode;
  read: () => Promise<SharePayload>;
  notes?: ReactNode;
  preparing?: boolean;
  blocked?: boolean;
}

const SLIDE = { duration: 0.2, ease: [0.2, 0, 0, 1] } as const;

export function ShareDialog({
  open,
  onOpenChange,
  target,
  tile,
  read,
  notes,
  preparing = false,
  blocked = false,
}: ShareDialogProps) {
  const t = useT();
  const secret = target.kind === "secret";
  const { link, creating, create, reset } = useCreateShare(target, read);
  const { data: protection } = useQuery({ ...protectionQuery, enabled: open && secret });
  const [oneTime, setOneTime] = useState(secret);
  const [validity, setValidity] = useState<ShareValidity>(DEFAULT_SHARE_VALIDITY);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const unprotected = secret && protection !== undefined && !protection.enabledAt;
  const step = link ? "ready" : unprotected ? "protect" : "options";

  const start = () => {
    setCopied(false);
    setLeaving(false);
    void create({ validity, oneTime });
  };

  const leave = () => {
    reset();
    setOneTime(secret);
    setValidity(DEFAULT_SHARE_VALIDITY);
    setCopied(false);
    setLeaving(false);
    onOpenChange(false);
  };

  const change = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (link && !copied && !leaving) return setLeaving(true);
    leave();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={change}
      leading={tile}
      title={t(link ? "shares.ready" : "shares.action")}
      description={target.name}
      contentClassName="gap-4.5 rounded-xl border-0 p-4.5 panel-lit sm:max-w-98"
      bodyClassName="-mx-4.5 -mb-4.5 px-4.5 pb-4.5"
    >
      <AnimatedHeight>
        <AnimatePresence initial={false} mode="wait">
          <m.div
            key={step}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={SLIDE}
            className="p-px"
          >
            {step === "protect" && <ShareProtectionOffer />}
            {step === "options" && (
              <div className="flex flex-col">
                <ShareOptions
                  kind={target.kind}
                  oneTime={oneTime}
                  validity={validity}
                  onOneTimeChange={setOneTime}
                  onValidityChange={setValidity}
                />
                {notes}
                <Button
                  loading={creating || preparing}
                  disabled={blocked}
                  onClick={start}
                  className="mt-4.5 h-11 text-sm font-semibold sm:h-10.5"
                >
                  {t("shares.create")}
                </Button>
                <p className="mt-3 text-center text-[12.5px] text-pretty text-muted-foreground">
                  {t(isLocalHost(window.location.hostname) ? "shares.localHint" : "shares.hint")}
                </p>
              </div>
            )}
            {link && (
              <ShareReady
                link={link}
                copied={copied}
                leaving={leaving}
                onCopied={() => setCopied(true)}
                onLeave={leave}
              />
            )}
          </m.div>
        </AnimatePresence>
        {open && !unprotected && (
          <ShareLinks target={target} onCancelled={(shareId) => shareId === link?.id && reset()} />
        )}
      </AnimatedHeight>
    </Dialog>
  );
}
