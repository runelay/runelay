import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { SECRET_APPROVALS, type SecretView } from "@runelay/shared";
import { useState } from "react";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { SecretApprovalTile } from "./secret-approval-tile";

const ROW = "flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2 text-left";

export function SecretApprovalRow({ secret }: { secret: SecretView }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { update } = useSecretActions(secret.id);
  const { approval, level } = secret;
  const text = (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <SecretApprovalTile approval={approval} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[11.5px] leading-4 text-muted-foreground">{t("secrets.detail.approval")}</span>
        <span className="text-[13px] leading-[18px]" title={t(`secrets.form.approvalHints.${approval}`)}>
          {t(`secrets.form.approvalOptions.${approval}`)}
        </span>
      </span>
    </span>
  );

  if (level !== "edit") return <div className={ROW}>{text}</div>;

  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
      className="w-72"
      trigger={
        <button
          type="button"
          className={cn(
            ROW,
            "outline-none transition-colors duration-150 hover:bg-foreground/[0.03] focus-visible:bg-foreground/[0.06] data-[state=open]:bg-foreground/[0.03]",
          )}
        >
          {text}
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={15}
            strokeWidth={1.8}
            aria-hidden
            className={cn("shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-90")}
          />
        </button>
      }
    >
      {SECRET_APPROVALS.map((mode) => (
        <DropdownMenuItem
          key={mode}
          checked={approval === mode}
          onSelect={() => approval !== mode && update.mutate({ secret, input: { approval: mode } })}
        >
          <span className="flex items-center gap-3">
            <SecretApprovalTile approval={mode} />
            <span className="flex min-w-0 flex-col">
              <span>{t(`secrets.form.approvalOptions.${mode}`)}</span>
              <span className="text-xs font-normal whitespace-normal text-muted-foreground">
                {t(`secrets.form.approvalHints.${mode}`)}
              </span>
            </span>
          </span>
        </DropdownMenuItem>
      ))}
    </DropdownMenu>
  );
}
