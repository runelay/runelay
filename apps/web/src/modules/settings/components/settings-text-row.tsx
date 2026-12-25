import type { IconSvgElement } from "@hugeicons/react";
import type { MemoryFolderColor } from "@runelay/shared";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { type FormEvent, type KeyboardEvent, useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { SettingsRow } from "./settings-row";

interface SettingsTextRowProps {
  icon: IconSvgElement;
  color: MemoryFolderColor;
  label: string;
  value: string;
  editable?: boolean;
  normalize: (draft: string) => string | null;
  onSave: (next: string) => void;
}

export function SettingsTextRow({
  icon,
  color,
  label,
  value,
  editable = true,
  normalize,
  onSave,
}: SettingsTextRowProps) {
  const t = useT();
  const id = useId();
  const transition = useReducedMotion() ? UI_REDUCED_MOTION : UI_SPRING;
  const [draft, setDraft] = useState<string | null>(null);
  const changed = draft !== null && draft.trim() !== value;
  const next = changed ? normalize(draft) : null;

  if (!editable) return <SettingsRow icon={icon} color={color} title={label} detail={value} />;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!next) return;
    setDraft(null);
    onSave(next);
  };

  const undo = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") setDraft(null);
  };

  return (
    <SettingsRow icon={icon} color={color} title={<label htmlFor={id}>{label}</label>} stacked>
      <form onSubmit={submit} className="flex w-full items-center sm:w-72">
        <Input
          id={id}
          value={draft ?? value}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={undo}
          aria-invalid={(changed && !next) || undefined}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 bg-background sm:h-8"
        />
        <AnimatePresence initial={false}>
          {changed && (
            <m.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "auto", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={transition}
              className="-my-1 flex shrink-0 justify-end overflow-hidden py-1 pl-2"
            >
              <Button type="submit" disabled={!next} className="h-11 sm:h-8">
                {t("settings.save")}
              </Button>
            </m.div>
          )}
        </AnimatePresence>
      </form>
    </SettingsRow>
  );
}
