import { ViewIcon, ViewOffIcon } from "@hugeicons/core-free-icons";
import type { SecretType } from "@runelay/shared";
import { CopyButton } from "@/components/ui/action/copy-button";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";
import { MaskedValue } from "@/modules/secrets/components/masked-value";

const ACTION = "size-11 text-muted-foreground sm:size-8.5";

interface SharedValueRowProps {
  type: SecretType;
  field?: string;
  label: string;
  value: string;
  plain: boolean;
  shown: boolean;
  onToggle: () => void;
}

export function SharedValueRow({ type, field, label, value, plain, shown, onToggle }: SharedValueRowProps) {
  const t = useT();
  const visible = plain || shown;

  return (
    <div className="flex min-h-15 items-center justify-between gap-2 py-2 pr-2 pl-4.5 sm:pr-3">
      <dl className="flex min-w-0 flex-1 flex-col gap-px">
        <dt className="text-[12.5px] wrap-anywhere text-muted-foreground">{label}</dt>
        <MaskedValue
          type={type}
          field={field}
          value={visible ? value : undefined}
          className={plain ? "font-sans text-sm leading-5 font-medium" : "text-[13px] leading-5"}
        />
      </dl>
      <div className="flex shrink-0 self-start sm:self-center">
        {!plain && (
          <IconAction
            icon={shown ? ViewOffIcon : ViewIcon}
            label={`${t(shown ? "secrets.detail.hide" : "secrets.detail.show")}: ${label}`}
            onClick={onToggle}
            className={ACTION}
          />
        )}
        <CopyButton value={value} label={`${t("secrets.detail.copy")}: ${label}`} className={ACTION} />
      </div>
    </div>
  );
}
