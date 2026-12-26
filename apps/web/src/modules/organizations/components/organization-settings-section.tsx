import { Delete02Icon, HashtagIcon, IdentityCardIcon, UserShield01Icon } from "@hugeicons/core-free-icons";
import { organizationCode, updateOrganizationSchema } from "@runelay/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PanelOrganizationIcon } from "@/components/layout/panel-icons";
import { translate, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { meQuery } from "@/modules/auth/api/session.api";
import { useUpdateOrganization } from "@/modules/organizations/hooks/use-update-organization";
import { organizationRoleLabel } from "@/modules/organizations/utils/organization-reference";
import { SettingsAction } from "@/modules/settings/components/settings-action";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsImageRow } from "@/modules/settings/components/settings-image-row";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { SettingsTextRow } from "@/modules/settings/components/settings-text-row";
import { useCan } from "@/modules/teams/hooks/use-can";
import { DeleteOrganizationDialog } from "./delete-organization-dialog";
import { OrganizationTile } from "./organization-tile";

const normalizeName = (draft: string) => updateOrganizationSchema.safeParse({ name: draft }).data?.name ?? null;

export function OrganizationSettingsSection() {
  const t = useT();
  const {
    data: { organization, organizations },
  } = useSuspenseQuery(meQuery);
  const update = useUpdateOrganization(organization.id);
  const [deleting, setDeleting] = useState(false);
  const editable = useCan("organization.settings");
  const code = organizationCode(organization.id);
  const roleName = organizationRoleLabel(organization, t);
  const onlyOne = organizations.length < 2;

  return (
    <>
      <SettingsGroup title={t("organizations.settings.logo")}>
        <SettingsImageRow
          leading={
            <OrganizationTile
              name={organization.name}
              seed={code}
              logo={organization.logo}
              className="size-13 rounded-xl text-lg"
            />
          }
          title={t("organizations.settings.logoTitle")}
          pickLabel={t(organization.logo ? "organizations.settings.changeLogo" : "organizations.settings.uploadLogo")}
          removeTitle={t("organizations.settings.removeLogoTitle")}
          removeDescription={t("organizations.settings.removeLogoDescription")}
          present={Boolean(organization.logo)}
          busy={update.isPending}
          editable={editable}
          onPick={(logo) =>
            update.mutate({ logo }, { onSuccess: () => toast(translate("organizations.settings.logoUpdated")) })
          }
          onRemove={() =>
            update.mutate({ logo: null }, { onSuccess: () => toast(translate("organizations.settings.logoRemoved")) })
          }
        />
      </SettingsGroup>
      <SettingsGroup title={t("organizations.settings.identity")}>
        <SettingsTextRow
          key={organization.id}
          icon={PanelOrganizationIcon}
          color="blue"
          label={t("organizations.settings.name")}
          value={organization.name}
          editable={editable}
          normalize={normalizeName}
          onSave={(name) =>
            update.mutate({ name }, { onSuccess: () => toast(translate("organizations.settings.nameSaved")) })
          }
        />
        <SettingsRow
          icon={HashtagIcon}
          color="gray"
          title={t("organizations.settings.slug")}
          detail={organization.slug}
        />
        <SettingsRow
          icon={IdentityCardIcon}
          color="purple"
          title={t("organizations.settings.code")}
          detail={t("organizations.settings.codeDetail", { code })}
        />
        {roleName && (
          <SettingsRow
            icon={UserShield01Icon}
            color="green"
            title={t("organizations.settings.role")}
            detail={roleName}
          />
        )}
      </SettingsGroup>
      {organization.role === "owner" && (
        <SettingsGroup title={t("organizations.settings.dangerTitle")}>
          <SettingsRow
            icon={Delete02Icon}
            color="red"
            title={t("organizations.settings.deleteLabel")}
            detail={t(onlyOne ? "organizations.settings.deleteOnlyOne" : "organizations.settings.deleteDescription")}
          >
            <SettingsAction
              disabled={onlyOne}
              onClick={() => setDeleting(true)}
              className="text-destructive not-disabled:hover:bg-destructive/10 not-disabled:hover:text-destructive"
            >
              {t("organizations.settings.deleteSubmit")}
            </SettingsAction>
          </SettingsRow>
        </SettingsGroup>
      )}
      <DeleteOrganizationDialog organization={organization} open={deleting} onOpenChange={setDeleting} />
    </>
  );
}
