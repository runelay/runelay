import type { SharePayload } from "@runelay/shared";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { isPlainSecretField } from "@/modules/secrets/constants/secret.constants";
import { fieldLabelKey } from "@/modules/secrets/utils/secret-fields";
import { sharedFields } from "@/modules/shares/utils/shared-fields";
import { SharedValueRow } from "./shared-value-row";

const SINGLE_LABEL = { ssh: "secrets.detail.privateKey", note: "secrets.detail.noteText" } as const;
const NOTHING: readonly string[] = [];

interface SharedSecretCardProps {
  payload: SharePayload<"secret">;
  className: string;
}

export function SharedSecretCard({ payload, className }: SharedSecretCardProps) {
  const t = useT();
  const [shown, setShown] = useState(NOTHING);
  const { type } = payload;

  const hideWhenAway = (node: HTMLElement | null) => {
    if (!node) return;
    const hide = () => {
      if (document.hidden) setShown(NOTHING);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  };

  const labelOf = (name: string) => {
    if (!name) return t(type === "ssh" || type === "note" ? SINGLE_LABEL[type] : "secrets.detail.value");
    const key = fieldLabelKey(type, name);
    return key ? t(key) : name;
  };

  const toggle = (name: string) =>
    setShown((names) => (names.includes(name) ? names.filter((other) => other !== name) : [...names, name]));

  return (
    <section
      ref={hideWhenAway}
      aria-label={payload.name}
      className={cn("w-full overflow-hidden rounded-xl [&>*+*]:hairline-t", className)}
    >
      {sharedFields(payload).map(({ name, value }) => (
        <SharedValueRow
          key={name}
          type={type}
          field={name || undefined}
          label={labelOf(name)}
          value={value}
          plain={isPlainSecretField(type, name)}
          shown={shown.includes(name)}
          onToggle={() => toggle(name)}
        />
      ))}
    </section>
  );
}
