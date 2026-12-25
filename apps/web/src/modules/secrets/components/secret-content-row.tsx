import { Copy01Icon, ViewIcon, ViewOffIcon } from "@hugeicons/core-free-icons";
import type { SecretView } from "@runelay/shared";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";
import { hideValue, WHOLE_VALUE } from "@/modules/protection/stores/reveal.store";
import { useRevealActions } from "@/modules/secrets/hooks/use-reveal-actions";
import { MaskedValue } from "./masked-value";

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
        <MaskedValue type={secret.type} field={field} value={value} />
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
