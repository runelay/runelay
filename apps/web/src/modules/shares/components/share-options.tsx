import { Clock01Icon, RepeatOne01Icon, UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { SHARE_VALIDITIES, type ShareKind, type ShareValidity } from "@runelay/shared";
import { Select } from "@/components/ui/form/select";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { ShareOptionRow } from "./share-option-row";

interface ShareOptionsProps {
  kind: ShareKind;
  oneTime: boolean;
  validity: ShareValidity;
  onOneTimeChange: (oneTime: boolean) => void;
  onValidityChange: (validity: ShareValidity) => void;
}

export function ShareOptions({ kind, oneTime, validity, onOneTimeChange, onValidityChange }: ShareOptionsProps) {
  const t = useT();
  const validities = SHARE_VALIDITIES.filter((value) => value !== "none" || kind !== "secret");

  return (
    <div className="rounded-2xl bg-foreground/[0.04] [&>*+*]:hairline-t">
      <ShareOptionRow icon={RepeatOne01Icon} label={t("shares.oneTime")}>
        <Switch checked={oneTime} onCheckedChange={onOneTimeChange} label={t("shares.oneTime")} />
      </ShareOptionRow>
      <ShareOptionRow icon={Clock01Icon} label={t("shares.validity")}>
        <Select
          label={`${t("shares.validity")}: ${t(`shares.validities.${validity}`)}`}
          value={validity}
          onChange={onValidityChange}
          align="end"
          indicator={UnfoldMoreIcon}
          options={validities.map((value) => ({ value, label: t(`shares.validities.${value}`) }))}
          className="h-10 w-auto gap-1.5 rounded-lg bg-foreground/[0.07] pr-2 pl-3 text-sm font-medium hover:bg-foreground/[0.1] sm:h-8.5 dark:bg-foreground/[0.07] dark:hover:bg-foreground/[0.1]"
          menuClassName="w-44"
        />
      </ShareOptionRow>
    </div>
  );
}
