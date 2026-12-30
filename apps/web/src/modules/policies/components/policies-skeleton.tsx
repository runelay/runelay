import { Link04Icon, Robot01Icon } from "@hugeicons/core-free-icons";
import { useSearch } from "@tanstack/react-router";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { ApprovalRowsSkeleton } from "@/modules/approvals/components/approval-rows-skeleton";
import { SecretBox } from "@/modules/secrets/components/secret-box";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsPageSkeleton } from "@/modules/settings/components/settings-page-skeleton";
import { SettingsRow } from "@/modules/settings/components/settings-row";

export function PoliciesSkeleton() {
  const t = useT();
  const onRequests = useSearch({ strict: false }).tab === "requests";

  return (
    <SettingsPageSkeleton title={t("policies.title")} description={t("policies.description")}>
      <SecretBox>
        <SettingsRow
          icon={Robot01Icon}
          color="purple"
          title={t("policies.agents.title")}
          detail={<TextBone>{t("policies.agents.off")}</TextBone>}
        >
          <Skeleton className="h-6 w-10 rounded-full" />
        </SettingsRow>
        <SettingsRow
          icon={Link04Icon}
          color="blue"
          title={t("shares.settings.title")}
          detail={<TextBone>{t("shares.settings.on")}</TextBone>}
        >
          <Skeleton className="h-6 w-10 rounded-full" />
        </SettingsRow>
      </SecretBox>
      <div className="@container flex flex-wrap items-center justify-between gap-3">
        <SegmentedBone
          fullWidth
          className="h-11 @sm:w-44 sm:h-9"
          labels={[t("policies.tabs.rules"), t("policies.tabs.requests")]}
          active={onRequests ? 1 : 0}
        />
        {onRequests ? (
          <Skeleton className="h-11 w-full @sm:w-44 rounded-lg sm:h-9" />
        ) : (
          <ButtonBone
            label={t("policies.newPolicy")}
            className="h-11 w-full justify-center pr-3 pl-9 @sm:w-44 sm:h-9"
          />
        )}
      </div>
      {onRequests ? (
        <ApprovalRowsSkeleton />
      ) : (
        <SettingsGroup title={t("policies.order")}>
          {BONE_WIDTHS.map(({ title, detail }) => (
            <SettingsRow
              key={title}
              leading={<Skeleton className="size-7.5 shrink-0 rounded-md" />}
              title={<TextBone className={title} />}
              detail={<TextBone className={detail} />}
            >
              <IconBone className="size-11 sm:size-8" />
              <Skeleton className="h-6 w-10 rounded-full" />
            </SettingsRow>
          ))}
        </SettingsGroup>
      )}
    </SettingsPageSkeleton>
  );
}
