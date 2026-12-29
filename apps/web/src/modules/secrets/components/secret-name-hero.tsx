import type { SecretType } from "@runelay/shared";
import { m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { CellInput } from "./cell-input";
import { CellMessage } from "./cell-message";
import { SecretTile } from "./secret-tile";

interface SecretNameHeroProps {
  type: SecretType;
  site: string | null;
  value: string;
  error?: string;
  autoFocus: boolean;
  onChange: (value: string) => void;
}

export function SecretNameHero({ type, site, value, error, autoFocus, onChange }: SecretNameHeroProps) {
  const t = useT();

  return (
    <div className="flex flex-col items-center pb-1 text-center">
      <m.span layoutId={`secret-type-${type}`} transition={UI_SPRING} className="flex">
        <SecretTile type={type} site={site} size="hero" />
      </m.span>
      <CellInput
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("secrets.form.name")}
        aria-invalid={Boolean(error) || undefined}
        placeholder={t("secrets.form.name")}
        autoCapitalize="none"
        autoFocus={autoFocus}
        className="mt-2.5 h-10 w-full rounded-lg bg-transparent px-3 text-center text-xl md:text-xl font-semibold tracking-[-0.02em] outline-none transition-colors duration-150 placeholder:font-semibold placeholder:text-muted-foreground/50 hover:bg-foreground/[0.03] focus:bg-foreground/[0.04]"
      />
      <CellMessage text={error} />
      <p className="mt-0.5 text-[12.5px] text-muted-foreground">{t(`secrets.types.${type}`)}</p>
    </div>
  );
}
