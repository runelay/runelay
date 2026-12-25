import type { SecretType } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { cardBrand, shownCardValue } from "@/modules/secrets/utils/card";
import { CardBrandMark } from "./card-brand-mark";

const DOTS = "••••••••••";
const CARD_DOTS = "•••• •••• •••• ••••";

interface MaskedValueProps {
  type: SecretType;
  field?: string;
  value?: string;
  className?: string;
}

export function MaskedValue({ type, field, value, className }: MaskedValueProps) {
  const t = useT();
  const visible = value !== undefined;
  const cardNumber = type === "card" && field === "number";
  const brand = visible && cardNumber ? cardBrand(value) : null;

  return (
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
                brand && "flex items-center gap-2",
                className,
              )
            : "text-[11px] leading-[18px] tracking-[0.22em]"
        }
      >
        {visible ? (
          <bdi>{type === "card" ? shownCardValue(field, value) : value}</bdi>
        ) : (
          <span>
            <span aria-hidden>{cardNumber ? CARD_DOTS : DOTS}</span>
            <span className="sr-only">{t("secrets.detail.hidden")}</span>
          </span>
        )}
        {brand && <CardBrandMark brand={brand} className="-my-0.5" />}
      </m.dd>
    </AnimatePresence>
  );
}
