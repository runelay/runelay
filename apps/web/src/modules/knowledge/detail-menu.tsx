import { Copy01Icon, Delete02Icon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { type ReactNode, useRef, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";

interface DetailMenuProps {
  slug: string;
  remove?: { label: string; title: string; description: string; run: () => Promise<unknown> };
  children?: ReactNode;
}

export function DetailMenu({ slug, remove, children }: DetailMenuProps) {
  const t = useT();
  const more = useRef<HTMLButtonElement>(null);
  const confirmNext = useRef(false);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const copy = () =>
    navigator.clipboard.writeText(slug).then(
      () => toast(t("common.actions.copied")),
      () => undefined,
    );

  return (
    <div className="contents">
      <IconAction
        icon={Copy01Icon}
        label={t("knowledge.copySlug")}
        className="max-sm:size-11"
        onClick={() => void copy()}
      />
      {(children || remove) && (
        <DropdownMenu
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={(event) => {
            if (!confirmNext.current) return;
            confirmNext.current = false;
            event.preventDefault();
            setConfirming(true);
          }}
          className="w-56"
          trigger={
            <IconAction ref={more} icon={MoreHorizontalIcon} label={t("knowledge.more")} className="max-sm:size-11" />
          }
        >
          {children}
          {remove && (
            <DropdownMenuItem
              icon={Delete02Icon}
              destructive
              onSelect={() => {
                confirmNext.current = true;
              }}
            >
              {remove.label}
            </DropdownMenuItem>
          )}
        </DropdownMenu>
      )}
      {remove && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          anchorRef={more}
          title={remove.title}
          description={remove.description}
          confirmLabel={remove.label}
          onConfirm={remove.run}
        />
      )}
    </div>
  );
}
