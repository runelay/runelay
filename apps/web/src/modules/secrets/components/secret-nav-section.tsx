import { Add01Icon } from "@hugeicons/core-free-icons";
import { PERSONAL_VAULT } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { linkOptions, useLocation } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { NavGlyphSwap } from "@/components/layout/nav-glyph-swap";
import {
  PanelAllSecretsIcon,
  PanelAllSecretsSolidIcon,
  PanelRequestsIcon,
  PanelRequestsSolidIcon,
} from "@/components/layout/panel-icons";
import { PanelSection } from "@/components/layout/panel-section";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { secretVaultsQuery } from "@/modules/secrets/api/secret-vaults.api";
import { useActiveVault } from "@/modules/secrets/hooks/use-active-vault";
import { useCan } from "@/modules/teams/hooks/use-can";
import { SecretNavLink } from "./secret-nav-link";
import { SecretVaultDialog } from "./secret-vault-dialog";
import { SecretVaultNavItem } from "./secret-vault-nav-item";
import { SecretVaultTile } from "./secret-vault-tile";

interface SecretNavSectionProps {
  scope: string;
  onNavigate?: () => void;
}

const REQUESTS_PATH = "/secrets/requests";

export function SecretNavSection({ scope, onNavigate }: SecretNavSectionProps) {
  const t = useT();
  const canCreate = useCan("roles.manage");
  const [creating, setCreating] = useState(false);
  const { data } = useQuery(secretVaultsQuery);
  const { data: requests } = useQuery(secretRequestsQuery);
  const { onSecrets, vault: activeVault } = useActiveVault();
  const onRequests = useLocation({ select: ({ pathname }) => pathname.startsWith(REQUESTS_PATH) });
  const onAll = onSecrets && !activeVault;
  const vaults = data?.vaults ?? [];
  const total = data && vaults.reduce((sum, { itemCount }) => sum + itemCount, data.personalCount);
  const waiting = requests?.items.length;
  const shared = { scope, onNavigate };

  return (
    <div className="flex flex-col gap-5">
      <PanelSection label="secrets.title" collapsible>
        <SecretNavLink
          {...shared}
          link={linkOptions({ to: "/secrets" })}
          icon={
            <NavGlyphSwap icon={PanelAllSecretsIcon} activeIcon={PanelAllSecretsSolidIcon} active={onAll} size={18} />
          }
          label={t("secrets.all")}
          count={total}
          active={onAll}
        />
        <SecretNavLink
          {...shared}
          link={linkOptions({ to: REQUESTS_PATH })}
          icon={
            <NavGlyphSwap icon={PanelRequestsIcon} activeIcon={PanelRequestsSolidIcon} active={onRequests} size={18} />
          }
          label={t("secrets.requests.title")}
          count={waiting || undefined}
          active={onRequests}
        />
      </PanelSection>
      <PanelSection
        label="secrets.vaults.label"
        collapsible
        action={
          canCreate && (
            <IconAction
              icon={Add01Icon}
              label={t("secrets.vaults.create")}
              onClick={() => setCreating(true)}
              className="size-6 text-muted-foreground [&_svg_*]:stroke-2"
            />
          )
        }
      >
        <SecretNavLink
          {...shared}
          link={linkOptions({ to: "/secrets", search: { vault: PERSONAL_VAULT } })}
          icon={<SecretVaultTile />}
          label={t("secrets.vaults.personal")}
          count={data?.personalCount}
          active={activeVault === PERSONAL_VAULT}
        />
        <ul className="flex flex-col gap-0.5">
          <AnimatePresence initial={false}>
            {vaults.map((vault) => (
              <m.li
                key={vault.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ ...UI_SPRING, mass: 0.7 }}
                className="overflow-hidden"
              >
                <SecretVaultNavItem {...shared} vault={vault} active={activeVault === vault.id} />
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
        <SecretVaultDialog open={creating} onOpenChange={setCreating} />
      </PanelSection>
    </div>
  );
}
