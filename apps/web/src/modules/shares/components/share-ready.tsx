import { Copy01Icon, Link04Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cue } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { ReadyLink } from "@/modules/shares/hooks/use-create-share";
import { maskedLink } from "@/modules/shares/utils/masked-link";

interface ShareReadyProps {
  link: ReadyLink;
  copied: boolean;
  leaving: boolean;
  onCopied: () => void;
  onLeave: () => void;
}

export function ShareReady({ link, copied, leaving, onCopied, onLeave }: ShareReadyProps) {
  const t = useT();
  const [failed, setFailed] = useState(false);

  const copy = () =>
    navigator.clipboard.writeText(link.url).then(
      () => {
        setFailed(false);
        cue("success");
        onCopied();
      },
      () => setFailed(true),
    );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex min-h-11.5 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] text-muted-foreground well">
        <HugeiconsIcon icon={Link04Icon} size={17} strokeWidth={1.6} className="shrink-0" />
        <span
          className={cn(SENSITIVE_CLASS, "min-w-0", failed ? "wrap-anywhere text-foreground select-all" : "truncate")}
        >
          {failed ? link.url : maskedLink(link.url)}
        </span>
      </div>
      <Button cue={false} onClick={copy} autoFocus className="h-11 rounded-xl text-sm font-semibold sm:h-10.5">
        <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={17} strokeWidth={1.8} />
        {t(copied ? "shares.copied" : "shares.copy")}
      </Button>
      {!copied && (
        <p role={leaving || failed ? "alert" : undefined} className="text-center text-[12.5px] text-muted-foreground">
          <span className={cn(leaving && "font-medium text-foreground")}>
            {t(failed ? "shares.copyFailed" : "shares.onceShown")}
          </span>
        </p>
      )}
      {leaving && !copied && (
        <Button variant="ghost" onClick={onLeave} className="h-11 sm:h-9">
          {t("shares.leave")}
        </Button>
      )}
    </div>
  );
}
