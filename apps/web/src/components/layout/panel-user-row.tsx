import { Logout03Icon, MoreHorizontalIcon, Settings01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AuthUser } from "@runelay/shared";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { SignOutDialog } from "./sign-out-dialog";
import { openContribute, useContributeSeen, useContributeVisible } from "./use-contribute";
import { UserAvatar } from "./user-avatar";

interface PanelUserRowProps {
  user: AuthUser;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function PanelUserRow({ user, onNavigate, mobile = false }: PanelUserRowProps) {
  const [open, setOpen] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const t = useT();
  const contributeSeen = useContributeSeen();
  const contributeVisible = useContributeVisible();
  const navigate = useNavigate();
  const notify = contributeVisible && !contributeSeen;
  const avatar = <UserAvatar name={user.name} seed={user.id} image={user.image} />;

  return (
    <div className={mobile ? "contents" : "flex items-center gap-2.5 px-2.5"}>
      {!mobile && (
        <>
          {avatar}
          <span className="min-w-0 flex-1 truncate text-[13px] text-foreground/90">{user.name}</span>
        </>
      )}
      <DropdownMenu
        open={open}
        onOpenChange={setOpen}
        side="top"
        align="end"
        className="w-48"
        trigger={
          mobile ? (
            <button
              type="button"
              className="mobile-more-row"
              aria-label={`${user.name}, ${t("layout.account.options")}`}
            >
              <span className="relative size-6">
                {avatar}
                {notify && (
                  <span
                    aria-hidden
                    className="absolute top-0 right-0 size-1.5 rounded-full bg-chart-1 ring-2 ring-panel"
                  />
                )}
              </span>
              <span className="truncate">{user.name}</span>
              <HugeiconsIcon
                aria-hidden
                icon={MoreHorizontalIcon}
                size={17}
                strokeWidth={1.6}
                className="text-muted-foreground"
              />
            </button>
          ) : (
            <Button variant="ghost" size="icon-sm" className="relative" aria-label={t("layout.account.options")}>
              <HugeiconsIcon icon={MoreHorizontalIcon} size={17} strokeWidth={1.6} />
              {notify && <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-chart-1" />}
            </Button>
          )
        }
      >
        <DropdownMenuItem
          icon={Settings01Icon}
          onSelect={() => {
            onNavigate?.();
            navigate({ to: "/settings/server" });
          }}
        >
          {t("common.actions.settings")}
        </DropdownMenuItem>
        {contributeVisible && (
          <DropdownMenuItem onSelect={openContribute}>
            <span aria-hidden className="w-[15px] text-center text-[15px] leading-none">
              ☕
            </span>
            {t("layout.account.contribute")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          icon={Logout03Icon}
          onSelect={() => {
            setOpen(false);
            setConfirmingSignOut(true);
          }}
        >
          {t("layout.account.signOut")}
        </DropdownMenuItem>
      </DropdownMenu>
      <SignOutDialog open={confirmingSignOut} onOpenChange={setConfirmingSignOut} />
    </div>
  );
}
