import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MEMORY_FOLDER_COLORS, ROLE_ICONS, type RoleColor, type RoleIcon } from "@runelay/shared";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { TILE_CLASS } from "@/components/ui/display/glass-tile";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FOLDER_COLOR_LABEL } from "@/modules/memory/constants/memory-folder.constants";
import { ROLE_ICON_GLYPH, ROLE_ICON_LABEL } from "@/modules/teams/constants/role-appearance.constants";

interface RoleAppearance {
  icon: RoleIcon;
  color: RoleColor;
}

interface RoleAppearancePickerProps extends RoleAppearance {
  editable: boolean;
  onChange: (next: Partial<RoleAppearance>) => void;
}

const TILE = "relative flex size-13 shrink-0 items-center justify-center rounded-xl tile-glass tile-glass-lifted";

export function RoleAppearancePicker({ icon, color, editable, onChange }: RoleAppearancePickerProps) {
  const t = useT();
  const still = useReducedMotion();
  const transition = still ? UI_REDUCED_MOTION : UI_SPRING;
  const layoutId = `role-icon-${useId()}`;
  const [open, setOpen] = useState(false);

  const glyph = (
    <AnimatePresence initial={false} mode="popLayout">
      <m.span
        key={icon}
        initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -20 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        exit={still ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
        transition={transition}
        className="flex"
      >
        <HugeiconsIcon icon={ROLE_ICON_GLYPH[icon]} size={30} strokeWidth={2} aria-hidden />
      </m.span>
    </AnimatePresence>
  );

  if (!editable) return <span className={cn(TILE, TILE_CLASS[color])}>{glyph}</span>;

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      className="w-[15.5rem] p-3"
      trigger={
        <button
          type="button"
          aria-label={t("teams.rolesPage.appearance")}
          className={cn(
            TILE,
            TILE_CLASS[color],
            "outline-none hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring/30 transition-[scale,filter] duration-200",
          )}
        >
          {glyph}
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">{t("teams.rolesPage.icon")}</legend>
          <div className="grid grid-cols-5 gap-1">
            {ROLE_ICONS.map((key) => {
              const selected = key === icon;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  aria-label={t(ROLE_ICON_LABEL[key])}
                  title={t(ROLE_ICON_LABEL[key])}
                  onClick={() => onChange({ icon: key })}
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-lg outline-none transition-colors duration-150 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring/30",
                    selected
                      ? "text-(--tile-glyph)"
                      : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
                  )}
                >
                  {selected && (
                    <m.span
                      layoutId={layoutId}
                      transition={transition}
                      className={cn("absolute inset-0 rounded-lg tile-glass", TILE_CLASS[color])}
                    />
                  )}
                  <HugeiconsIcon icon={ROLE_ICON_GLYPH[key]} size={18} strokeWidth={2} className="relative" />
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">{t("teams.rolesPage.color")}</legend>
          <div className="flex justify-between gap-1 pointer-coarse:flex-wrap pointer-coarse:justify-start pointer-coarse:gap-2">
            {MEMORY_FOLDER_COLORS.map((swatch) => {
              const selected = swatch === color;
              return (
                <button
                  key={swatch}
                  type="button"
                  aria-pressed={selected}
                  aria-label={t(FOLDER_COLOR_LABEL[swatch])}
                  title={t(FOLDER_COLOR_LABEL[swatch])}
                  onClick={() => onChange({ color: swatch })}
                  className={cn(
                    "relative flex size-5 items-center justify-center rounded-full tile-glass pointer-coarse:size-9 outline-none transition-[scale,outline-color] duration-200 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring/50",
                    TILE_CLASS[swatch],
                    selected && "outline-2 outline-offset-2 outline-ring",
                  )}
                >
                  {selected && (
                    <m.span
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={transition}
                    >
                      <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.6} />
                    </m.span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
    </Popover>
  );
}
