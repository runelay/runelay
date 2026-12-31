import type { SecretView } from "@runelay/shared";
import { useCallback } from "react";
import { useT } from "@/lib/i18n";
import { useRevealedValues, watchRevealedSecret, WHOLE_VALUE } from "@/modules/protection/stores/reveal.store";
import { fieldLabelKey } from "@/modules/secrets/utils/secret-fields";
import { isSiteField } from "@/modules/secrets/utils/secret-site";
import { SecretBox } from "./secret-box";
import { SecretContentRow } from "./secret-content-row";
import { SecretRevealBar } from "./secret-reveal-bar";

export function SecretContent({ secret }: { secret: SecretView }) {
  const t = useT();
  const shown = useRevealedValues();
  const { id, fieldNames, type } = secret;
  const watch = useCallback((node: HTMLDivElement | null) => (node ? watchRevealedSecret(id) : undefined), [id]);
  const revealable = secret.level === "edit";
  const single =
    type === "ssh" ? "secrets.detail.privateKey" : type === "note" ? "secrets.detail.noteText" : "secrets.detail.value";
  const rows = fieldNames?.map((name) => {
    const labelKey = fieldLabelKey(type, name);
    return { name, label: labelKey ? t(labelKey) : name };
  }) ?? [{ name: WHOLE_VALUE, label: t(single) }];

  return (
    <div key={id} ref={watch} className="flex flex-col gap-2">
      <SecretBox>
        {rows.map(({ name, label }) => (
          <SecretContentRow
            key={name}
            secret={secret}
            field={name || undefined}
            label={label}
            value={isSiteField(type, name) ? (secret.site ?? undefined) : shown.get(name)}
            site={isSiteField(type, name)}
            revealable={revealable}
          />
        ))}
      </SecretBox>
      {revealable && <SecretRevealBar secret={secret} />}
    </div>
  );
}
