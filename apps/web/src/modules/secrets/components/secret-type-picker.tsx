import { Link04Icon } from "@hugeicons/core-free-icons";
import { SECRET_TYPES, type SecretType } from "@runelay/shared";
import { m } from "motion/react";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { SecretTypeTile } from "./secret-type-tile";

interface SecretTypePickerProps {
  onPick: (type: SecretType) => void;
  onPaste: () => void;
  onImport?: () => void;
}

const OPTION =
  "pressable rounded-xl bg-foreground/[0.045] text-left outline-none hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-foreground/[0.055] dark:hover:bg-foreground/10";

export function SecretTypePicker({ onPick, onPaste, onImport }: SecretTypePickerProps) {
  const t = useT();

  return (
    <div className="flex flex-col gap-2">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SECRET_TYPES.map((type) => (
          <li key={type} className="flex">
            <button type="button" onClick={() => onPick(type)} className={`${OPTION} flex w-full flex-col gap-3 p-3.5`}>
              <m.span layoutId={`secret-type-${type}`} transition={UI_SPRING} className="flex w-fit">
                <SecretTypeTile type={type} />
              </m.span>
              <span className="flex flex-col">
                <span className="text-[13px] font-semibold">{t(`secrets.types.${type}`)}</span>
                <span className="text-xs text-muted-foreground">{t(`secrets.typeHints.${type}`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onPaste} className={`${OPTION} flex w-full items-center gap-3 p-3.5`}>
        <SecretTypeTile type="env" />
        <span className="flex min-w-0 flex-col">
          <span className="text-[13px] font-semibold">{t("secrets.create.pasteAction")}</span>
          <span className="text-xs text-muted-foreground">{t("secrets.create.pasteActionHint")}</span>
        </span>
      </button>
      {onImport && (
        <button type="button" onClick={onImport} className={`${OPTION} flex w-full items-center gap-3 p-3.5`}>
          <GlassTile icon={Link04Icon} color="gray" size="md" />
          <span className="flex min-w-0 flex-col">
            <span className="text-[13px] font-semibold">{t("shares.import.action")}</span>
            <span className="text-xs text-muted-foreground">{t("shares.import.description.secret")}</span>
          </span>
        </button>
      )}
    </div>
  );
}
