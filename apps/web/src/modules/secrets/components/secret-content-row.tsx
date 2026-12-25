import { Copy01Icon, ViewIcon, ViewOffIcon } from "@hugeicons/core-free-icons";
import type { SecretView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { hideValue, WHOLE_VALUE } from "@/modules/protection/stores/reveal.store";
import { useRevealActions } from "@/modules/secrets/hooks/use-reveal-actions";

const DOTS = "••••••••••";
const ACTION = "size-11 text-muted-foreground sm:size-8";

interface SecretContentRowProps {
  secret: SecretView;
  field?: string;
  label: string;
  value?: string;
  revealable: boolean;
}

export function SecretContentRow({ secret, field, label, value, revealable }: SecretContentRowProps) {
  const t = useT();
  const { reveal, copy } = useRevealActions(secret);
  const visible = value !== undefined;

  return (
    <div className="flex min-h-12 items-center gap-1 py-2 pr-1.5 pl-3.5">
      <dl className="flex min-w-0 flex-1 flex-col">
        <dt title={field} className="text-[11.5px] leading-4 wrap-anywhere text-muted-foreground">
          {label}
        </dt>
        <AnimatePresence initial={false} mode="popLayout">
          <m.dd
            key={visible ? "value" : "dots"}
            initial={{ opacity: 0, filter: "blur(4px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.18 }}
            className={
              visible
                ? cn(
                    SENSITIVE_CLASS,
                    "max-h-64 overflow-y-auto font-mono text-[12.5px] leading-[18px] whitespace-pre-wrap wrap-anywhere",
                  )
                : "text-[11px] leading-[18px] tracking-[0.22em]"
            }
          >
            {visible ? (
              value
            ) : (
              <span>
                <span aria-hidden>{DOTS}</span>
                <span className="sr-only">{t("secrets.detail.hidden")}</span>
              </span>
            )}
          </m.dd>
        </AnimatePresence>
      </dl>
      {revealable && (
        <div className="flex shrink-0 self-start sm:self-center">
          <IconAction
            icon={visible ? ViewOffIcon : ViewIcon}
            label={`${t(visible ? "secrets.detail.hide" : "secrets.detail.show")}: ${label}`}
            loading={reveal.isPending && reveal.variables === field}
            onClick={() => (visible ? hideValue(field ?? WHOLE_VALUE) : reveal.mutate(field))}
            className={ACTION}
          />
          <IconAction
            icon={Copy01Icon}
            label={`${t("secrets.detail.copy")}: ${label}`}
            loading={copy.isPending}
            onClick={() => copy.mutate(field)}
            className={ACTION}
          />
        </div>
      )}
    </div>
  );
}
