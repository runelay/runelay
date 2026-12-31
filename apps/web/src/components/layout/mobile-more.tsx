import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { Accordion } from "radix-ui";
import { useT } from "@/lib/i18n";
import { meQuery } from "@/modules/auth/api/session.api";
import { GettingStartedCard } from "@/modules/onboarding/components/getting-started-card";
import { OrganizationSwitcher } from "@/modules/organizations/components/organization-switcher";
import { MENU_CATEGORIES } from "./nav-items";
import { PanelProfileIcon } from "./panel-icons";
import { PanelLink } from "./panel-link";
import { PanelUserRow } from "./panel-user-row";
import { UpdateButton } from "./update-button";

export function MobileMore({ onNavigate }: { onNavigate: () => void }) {
  const t = useT();
  const { data: me } = useSuspenseQuery(meQuery);
  const inSetup = useLocation({ select: ({ pathname }) => pathname === "/setup" });
  return (
    <nav aria-label={t("layout.nav.more")} className="mobile-menu" data-mobile-more>
      <OrganizationSwitcher me={me} mobile />
      <UpdateButton mobile />
      <PanelUserRow mobile user={me.user} onNavigate={onNavigate} />
      <Accordion.Root type="single" collapsible>
        {MENU_CATEGORIES.flatMap((category) =>
          category.sections.map(({ label, items }) => {
            const links = items.filter(
              (item) => !item.permission || me.organization.permissions.includes(item.permission),
            );
            if (!links.length) return null;
            return (
              <Accordion.Item key={label} value={label}>
                <Accordion.Header>
                  <Accordion.Trigger className="mobile-more-row group data-[state=open]:bg-foreground/5">
                    <HugeiconsIcon
                      aria-hidden
                      icon={label === "layout.nav.account" ? PanelProfileIcon : category.icon}
                      size={18}
                    />
                    <span className="truncate">{t(label)}</span>
                    <HugeiconsIcon
                      aria-hidden
                      icon={ArrowDown01Icon}
                      size={16}
                      className="text-muted-foreground motion-safe:transition-transform group-data-[state=open]:rotate-180"
                    />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content>
                  {links.map((item) => (
                    <PanelLink key={item.label} item={item} scope="mobile" onNavigate={onNavigate} />
                  ))}
                  {category.id === "access" && !inSetup && (
                    <GettingStartedCard mobile organizationId={me.organization.id} onNavigate={onNavigate} />
                  )}
                </Accordion.Content>
              </Accordion.Item>
            );
          }),
        )}
      </Accordion.Root>
    </nav>
  );
}
