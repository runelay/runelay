import { Add01Icon, UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type MeView, organizationCode, type OrganizationView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { beforeDraftLoss } from "@/modules/drafts/stores/draft-loss.store";
import { useOrganizationRefresh } from "@/modules/organizations/hooks/use-organization-refresh";
import { useSwitchOrganization } from "@/modules/organizations/hooks/use-switch-organization";
import { organizationReference } from "@/modules/organizations/utils/organization-reference";
import { CreateOrganizationDialog } from "./create-organization-dialog";
import { OrganizationOption } from "./organization-option";
import { OrganizationTile } from "./organization-tile";

interface OrganizationSwitcherProps {
  me: MeView;
  mobile?: boolean;
}

export function OrganizationSwitcher({ me, mobile = false }: OrganizationSwitcherProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const switchOrganization = useSwitchOrganization();
  const refresh = useOrganizationRefresh();
  const active = (switchOrganization.isPending && switchOrganization.variables) || me.organization;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) refresh();
  };

  const select = (organization: OrganizationView) => {
    setOpen(false);
    if (organization.id === active.id) return;
    beforeDraftLoss(() => switchOrganization.mutateAsync(organization));
  };

  return (
    <div className="min-w-0 flex-1">
      <Popover
        open={open}
        onOpenChange={changeOpen}
        className="w-60"
        trigger={
          <m.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={switchOrganization.isPending}
            className={
              mobile
                ? "mobile-more-row transition-colors disabled:opacity-70"
                : "flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-lg px-1.5 text-left transition-colors duration-200 hover:bg-sidebar-active disabled:opacity-70 lg:min-h-10"
            }
          >
            <AnimatePresence initial={false} mode="popLayout">
              <m.span
                key={active.id}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                className={
                  mobile ? "col-span-2 flex min-w-0 items-center gap-2.5" : "flex min-w-0 flex-1 items-center gap-2.5"
                }
              >
                <OrganizationTile
                  className={mobile ? "size-6" : undefined}
                  name={active.name}
                  seed={organizationCode(active.id)}
                  logo={active.logo}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14px] leading-[18px] font-medium">{active.name}</span>
                  <span className="truncate text-[11px] leading-[14px] text-muted-foreground tabular-nums">
                    {organizationReference(active, t)}
                  </span>
                </span>
              </m.span>
            </AnimatePresence>
            <HugeiconsIcon
              icon={UnfoldMoreIcon}
              size={15}
              strokeWidth={2.2}
              className="shrink-0 text-muted-foreground"
            />
          </m.button>
        }
      >
        <p className="px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase">
          {t("organizations.switcher.heading")}
        </p>
        <div className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
          {me.organizations.map((organization) => (
            <OrganizationOption
              key={organization.id}
              organization={organization}
              active={organization.id === active.id}
              onSelect={select}
            />
          ))}
        </div>
        <div className="-mx-1.5 my-1.5 h-px bg-border" />
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setCreating(true);
          }}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-foreground/[0.06] hover:text-foreground sm:min-h-9"
        >
          <span className="flex size-6 items-center justify-center">
            <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={1.8} />
          </span>
          {t("organizations.switcher.create")}
        </button>
      </Popover>
      <CreateOrganizationDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
