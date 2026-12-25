import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useT } from "@/lib/i18n";
import { setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { THEME_OPTIONS } from "@/modules/settings/constants/settings.constants";
import { SettingsGroup } from "./settings-group";
import { ThemePreview } from "./theme-preview";

export function ThemeSetting() {
  const theme = useTheme();
  const t = useT();

  return (
    <SettingsGroup title={t("settings.preferences.theme")}>
      <fieldset className="grid grid-cols-3 gap-2.5 p-3 sm:gap-4 sm:p-4">
        <legend className="sr-only">{t("settings.preferences.theme")}</legend>
        {THEME_OPTIONS.map(({ value, label }) => {
          const selected = value === theme;
          return (
            <label key={value} className="group flex min-w-0 cursor-pointer flex-col gap-2">
              <input
                type="radio"
                name="theme"
                value={value}
                checked={selected}
                onChange={() => setTheme(value)}
                data-sound="toggle"
                className="peer sr-only"
              />
              <span
                className={cn(
                  "relative aspect-[8/5] overflow-hidden rounded-lg shadow-xs ring-1 ring-foreground/10 transition-[box-shadow,scale] duration-200 ease-out group-active:scale-[0.98] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring/40",
                  selected ? "ring-2 ring-foreground" : "group-hover:ring-foreground/25",
                )}
              >
                <ThemePreview mode={value === "dark" ? "dark" : "light"} />
                {value === "system" && (
                  <ThemePreview mode="dark" className="[clip-path:polygon(56%_0,100%_0,100%_100%,44%_100%)]" />
                )}
              </span>
              <span className="flex min-h-5 items-center justify-center gap-1.5 text-[13px]">
                <span className={cn("truncate", selected ? "font-medium" : "text-muted-foreground")}>{t(label)}</span>
                {selected && <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.2} className="shrink-0" />}
              </span>
            </label>
          );
        })}
      </fieldset>
    </SettingsGroup>
  );
}
