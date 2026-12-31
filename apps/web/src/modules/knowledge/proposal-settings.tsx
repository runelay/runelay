import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeCapabilities } from "@runelay/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Switch } from "@/components/ui/form/switch";
import { Popover } from "@/components/ui/overlay/popover";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { capabilities, useChange } from "./api";

export function ProposalSettings({ caps }: { caps: KnowledgeCapabilities }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  const client = useQueryClient();
  const toggle = useChange(
    (requireReview: boolean) => api.patch<KnowledgeCapabilities>("/knowledge/settings", { requireReview }),
    (next) => client.setQueryData(capabilities.queryKey, next),
  );
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      fitViewport
      className="w-72 p-3"
      trigger={
        <Button
          type="button"
          size="icon"
          className="size-11 sm:size-9"
          variant="ghost"
          aria-label={t("knowledge.reviewSettings")}
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2} aria-hidden />
        </Button>
      }
    >
      <div className="flex items-center justify-between gap-3 text-[13px] font-medium">
        <label className="whitespace-nowrap" htmlFor={id}>
          {t("knowledge.required")}
        </label>
        <Switch
          className="shrink-0"
          id={id}
          checked={toggle.isPending ? toggle.variables : caps.requireReview}
          label={t("knowledge.required")}
          onCheckedChange={(value) => toggle.mutate(value)}
          disabled={toggle.isPending}
        />
      </div>
      <p className="mt-1 text-pretty text-xs leading-5 text-muted-foreground">{t("knowledge.reviewSettingsHint")}</p>
    </Popover>
  );
}
