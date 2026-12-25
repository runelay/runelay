import { AnimatePresence, m } from "motion/react";
import { TILE_CLASS } from "@/components/ui/display/glass-tile";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { SECRET_TYPE_COLOR } from "@/modules/secrets/constants/secret.constants";
import { cardBrand, previewCardNumber } from "@/modules/secrets/utils/card";
import type { FieldDraft } from "@/modules/secrets/utils/secret-fields";
import { CardBrandMark } from "./card-brand-mark";
import { CardChip } from "./card-chip";
import { CardPreviewLine } from "./card-preview-line";

export function CardPreview({ fields }: { fields: FieldDraft[] }) {
  const t = useT();
  const typed = (name: string) => fields.find((field) => field.name === name)?.value ?? "";
  const number = typed("number");
  const expiryKept = fields.some(({ name, stored }) => name === "expiry" && stored);
  const brand = cardBrand(number);

  return (
    <m.div
      aria-hidden
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={UI_SPRING}
      className={cn(
        SENSITIVE_CLASS,
        "flex aspect-[1.586] w-full flex-col overflow-hidden rounded-xl px-5 py-4.5 select-none card-face",
        TILE_CLASS[SECRET_TYPE_COLOR.card],
      )}
    >
      <div className="flex h-7.5 items-center justify-between">
        <CardChip />
        <AnimatePresence initial={false} mode="popLayout">
          {brand && (
            <m.span
              key={brand}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={UI_SPRING}
              className="origin-right scale-130"
            >
              <CardBrandMark brand={brand} />
            </m.span>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-auto text-[clamp(1rem,5.2vw,1.2rem)] font-medium tracking-[0.07em] whitespace-nowrap tabular-nums">
        {previewCardNumber(number).map(({ at, text, typed: filled }) => (
          <span key={at} className={cn("transition-opacity duration-150", !filled && "opacity-45")}>
            {text}
          </span>
        ))}
      </p>
      <div className="mt-3.5 flex gap-5 text-[13px] font-medium tracking-[0.02em]">
        <CardPreviewLine
          label={t("secrets.form.previewName")}
          value={typed("cardholder").toUpperCase()}
          empty="••••••••"
          className="flex-1"
        />
        <CardPreviewLine
          label={t("secrets.fieldLabels.expiry")}
          value={typed("expiry")}
          empty={expiryKept ? "••/••" : t("secrets.form.expiryExample")}
        />
        <CardPreviewLine label={t("secrets.fieldLabels.securityCode")} value="" empty="•••" />
      </div>
    </m.div>
  );
}
