import { FileValidationIcon } from "@hugeicons/core-free-icons";
import { linkOptions } from "@tanstack/react-router";
import type { NavCategory } from "./nav.types";
import {
  PanelAboutIcon,
  PanelAboutSolidIcon,
  PanelActivityIcon,
  PanelActivitySolidIcon,
  PanelCatalogIcon,
  PanelCatalogSolidIcon,
  PanelInstalledIcon,
  PanelInstalledSolidIcon,
  PanelOrganizationIcon,
  PanelOrganizationSolidIcon,
  PanelOverviewIcon,
  PanelOverviewSolidIcon,
  PanelPoliciesIcon,
  PanelPoliciesSolidIcon,
  PanelPreferencesIcon,
  PanelPreferencesSolidIcon,
  PanelProfileIcon,
  PanelProfileSolidIcon,
  PanelRolesIcon,
  PanelRolesSolidIcon,
  PanelSecurityIcon,
  PanelSecuritySolidIcon,
  PanelServerIcon,
  PanelServerSolidIcon,
  PanelSetupIcon,
  PanelSetupSolidIcon,
  PanelSkillsIcon,
  PanelSkillsSolidIcon,
  PanelUsageIcon,
  PanelUsageSolidIcon,
} from "./panel-icons";
import {
  RailAppsIcon,
  RailAppsSolidIcon,
  RailBookIcon,
  RailBookSolidIcon,
  RailHomeIcon,
  RailHomeSolidIcon,
  RailKeyIcon,
  RailKeySolidIcon,
  RailLockIcon,
  RailLockSolidIcon,
  RailSettingsIcon,
  RailSettingsSolidIcon,
  RailTeamIcon,
  RailTeamSolidIcon,
} from "./rail-icons";

const APPROVALS_PATH = "/approvals";

export const NAV_SEARCH_DEFAULTS: Record<string, string> = { tab: "catalog" };

export const HOME_CATEGORY = {
  id: "home",
  label: "layout.nav.home",
  icon: RailHomeIcon,
  activeIcon: RailHomeSolidIcon,
  link: linkOptions({ to: "/overview" }),
  paths: ["/overview", "/activity", "/usage"],
  sections: [
    {
      label: "layout.nav.home",
      items: [
        {
          label: "layout.nav.overview",
          icon: PanelOverviewIcon,
          activeIcon: PanelOverviewSolidIcon,
          link: linkOptions({ to: "/overview" }),
        },
        {
          label: "layout.nav.activity",
          icon: PanelActivityIcon,
          activeIcon: PanelActivitySolidIcon,
          link: linkOptions({ to: "/activity" }),
        },
        {
          label: "layout.nav.usage",
          icon: PanelUsageIcon,
          activeIcon: PanelUsageSolidIcon,
          link: linkOptions({ to: "/usage" }),
        },
      ],
    },
  ],
} satisfies NavCategory;

export const NAV_CATEGORIES: NavCategory[] = [
  HOME_CATEGORY,
  {
    id: "connections",
    label: "layout.nav.connections",
    icon: RailAppsIcon,
    activeIcon: RailAppsSolidIcon,
    link: linkOptions({ to: "/connectors" }),
    paths: ["/connectors"],
    showInstalled: true,
    sections: [
      {
        label: "layout.nav.connectors",
        items: [
          {
            label: "layout.nav.catalog",
            icon: PanelCatalogIcon,
            activeIcon: PanelCatalogSolidIcon,
            link: linkOptions({ to: "/connectors", search: { tab: "catalog" } }),
          },
          {
            label: "layout.nav.installed",
            icon: PanelInstalledIcon,
            activeIcon: PanelInstalledSolidIcon,
            link: linkOptions({ to: "/connectors", search: { tab: "installed" } }),
          },
        ],
      },
    ],
  },
  {
    id: "secrets",
    label: "layout.nav.secrets",
    icon: RailLockIcon,
    activeIcon: RailLockSolidIcon,
    link: linkOptions({ to: "/secrets" }),
    paths: ["/secrets"],
    showSecretVaults: true,
    sections: [],
  },
  {
    id: "context",
    label: "layout.nav.context",
    icon: RailBookIcon,
    activeIcon: RailBookSolidIcon,
    link: linkOptions({ to: "/memory" }),
    paths: ["/memory", "/skills", "/reviews"],
    showMemoryFolders: true,
    sections: [
      {
        label: "layout.nav.context",
        items: [
          {
            label: "layout.nav.memory",
            icon: RailBookIcon,
            activeIcon: RailBookSolidIcon,
            link: linkOptions({ to: "/memory" }),
            total: "memories",
          },
          {
            label: "layout.nav.skills",
            icon: PanelSkillsIcon,
            activeIcon: PanelSkillsSolidIcon,
            link: linkOptions({ to: "/skills" }),
            total: "skills",
          },
          {
            label: "knowledge.proposals",
            icon: FileValidationIcon,
            activeIcon: FileValidationIcon,
            link: linkOptions({ to: "/reviews" }),
            total: "pendingProposals",
          },
        ],
      },
    ],
  },
  {
    id: "access",
    label: "layout.nav.access",
    icon: RailKeyIcon,
    activeIcon: RailKeySolidIcon,
    link: linkOptions({ to: "/api-keys" }),
    paths: ["/api-keys", "/setup"],
    sections: [
      {
        label: "layout.nav.agents",
        items: [
          {
            label: "layout.nav.apiKeys",
            icon: RailKeyIcon,
            activeIcon: RailKeySolidIcon,
            link: linkOptions({ to: "/api-keys" }),
          },
          {
            label: "layout.nav.setupAgents",
            icon: PanelSetupIcon,
            activeIcon: PanelSetupSolidIcon,
            link: linkOptions({ to: "/setup" }),
          },
        ],
      },
    ],
  },
  {
    id: "team",
    label: "layout.nav.team",
    icon: RailTeamIcon,
    activeIcon: RailTeamSolidIcon,
    link: linkOptions({ to: "/members" }),
    paths: ["/members"],
    sections: [
      {
        label: "layout.nav.team",
        items: [
          {
            label: "layout.nav.members",
            icon: RailTeamIcon,
            activeIcon: RailTeamSolidIcon,
            link: linkOptions({ to: "/members" }),
            exact: true,
          },
          {
            label: "layout.nav.roles",
            icon: PanelRolesIcon,
            activeIcon: PanelRolesSolidIcon,
            link: linkOptions({ to: "/members/roles" }),
          },
        ],
      },
    ],
  },
];

export const SETTINGS_CATEGORY = {
  id: "settings",
  label: "layout.nav.settings",
  icon: RailSettingsIcon,
  activeIcon: RailSettingsSolidIcon,
  link: linkOptions({ to: "/settings/server" }),
  paths: ["/settings", APPROVALS_PATH],
  sections: [
    {
      label: "layout.nav.account",
      items: [
        {
          label: "layout.nav.profile",
          icon: PanelProfileIcon,
          activeIcon: PanelProfileSolidIcon,
          link: linkOptions({ to: "/settings/profile" }),
        },
        {
          label: "layout.nav.security",
          icon: PanelSecurityIcon,
          activeIcon: PanelSecuritySolidIcon,
          link: linkOptions({ to: "/settings/security" }),
        },
        {
          label: "layout.nav.preferences",
          icon: PanelPreferencesIcon,
          activeIcon: PanelPreferencesSolidIcon,
          link: linkOptions({ to: "/settings/preferences" }),
        },
      ],
    },
    {
      label: "layout.nav.workspace",
      items: [
        {
          label: "layout.nav.organization",
          icon: PanelOrganizationIcon,
          activeIcon: PanelOrganizationSolidIcon,
          link: linkOptions({ to: "/settings/organization" }),
        },
        {
          label: "layout.nav.policies",
          icon: PanelPoliciesIcon,
          activeIcon: PanelPoliciesSolidIcon,
          link: linkOptions({ to: "/settings/policies" }),
          alsoActiveOn: APPROVALS_PATH,
          showPendingApprovals: true,
        },
        {
          label: "layout.nav.server",
          icon: PanelServerIcon,
          activeIcon: PanelServerSolidIcon,
          link: linkOptions({ to: "/settings/server" }),
        },
        {
          label: "layout.nav.about",
          icon: PanelAboutIcon,
          activeIcon: PanelAboutSolidIcon,
          link: linkOptions({ to: "/settings/about" }),
        },
      ],
    },
  ],
} satisfies NavCategory;

export const MOBILE_CATEGORIES = NAV_CATEGORIES.filter(({ id }) =>
  ["home", "connections", "secrets", "context"].includes(id),
);

const ALL_CATEGORIES = [...NAV_CATEGORIES, SETTINGS_CATEGORY];

export const MENU_CATEGORIES: NavCategory[] = ALL_CATEGORIES.filter(
  (category) => !MOBILE_CATEGORIES.includes(category),
);

export const categoryForPath = (pathname: string) =>
  ALL_CATEGORIES.find(({ paths }) => paths.some((path) => pathname === path || pathname.startsWith(`${path}/`))) ??
  HOME_CATEGORY;
