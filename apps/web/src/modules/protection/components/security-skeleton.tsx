import { RECOVERY_CODE_COUNT } from "@runelay/shared";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { readStorage } from "@/lib/storage";
import { PROTECTED_KEY } from "@/modules/protection/api/protection.api";
import {
  AuthenticatorIcon,
  PasswordIcon,
  RecoveryKeyIcon,
  UnlockedIcon,
} from "@/modules/protection/constants/protection-icons";
import { SecretBox } from "@/modules/secrets/components/secret-box";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsPageSkeleton } from "@/modules/settings/components/settings-page-skeleton";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { SessionRowSkeleton } from "./session-row-skeleton";

const ACTION = "h-11 px-3 sm:h-8";

export function SecuritySkeleton() {
  const t = useT();
  const enabled = readStorage(PROTECTED_KEY) === "true";

  return (
    <SettingsPageSkeleton title={t("protection.title")} description={t("protection.description")}>
      {enabled ? (
        <>
          <SettingsGroup title={t("protection.devices.title")}>
            <SessionRowSkeleton />
          </SettingsGroup>
          <SettingsGroup title={t("protection.methods.title")}>
            <SettingsRow
              icon={AuthenticatorIcon}
              color="purple"
              title={t("protection.methods.totp")}
              detail={t("protection.methods.totpHint")}
            >
              <ButtonBone label={t("protection.methods.replace")} className={ACTION} />
            </SettingsRow>
            <SettingsRow
              icon={RecoveryKeyIcon}
              color="yellow"
              title={t("protection.methods.recovery")}
              detail={
                <TextBone>
                  {t("protection.methods.recoveryLeft", { count: RECOVERY_CODE_COUNT, total: RECOVERY_CODE_COUNT })}
                </TextBone>
              }
            >
              <ButtonBone label={t("protection.methods.renew")} className={ACTION} />
            </SettingsRow>
          </SettingsGroup>
        </>
      ) : (
        <SecretBox>
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            <Skeleton className="size-13 shrink-0 rounded-xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 className="text-[15px] font-semibold">{t("protection.off.title")}</h2>
              <p className="text-[13px] text-pretty text-muted-foreground">{t("protection.off.description")}</p>
            </div>
            <Skeleton className="h-11 rounded-lg px-3.5 text-[13px] font-medium sm:h-8">
              <span className="invisible">{t("protection.off.action")}</span>
            </Skeleton>
          </div>
        </SecretBox>
      )}
      <SettingsGroup title={t("protection.password.group")}>
        <SettingsRow icon={PasswordIcon} color="blue" title={t("protection.password.title")}>
          <ButtonBone label={t("protection.password.action")} className={ACTION} />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("protection.sessions.title")}>
        <SessionRowSkeleton />
      </SettingsGroup>
      {enabled && (
        <SettingsGroup title={t("protection.disable.group")}>
          <SettingsRow
            icon={UnlockedIcon}
            color="gray"
            title={t("protection.disable.title")}
            detail={t("protection.disable.detail")}
          >
            <ButtonBone label={t("protection.disable.action")} className={ACTION} />
          </SettingsRow>
        </SettingsGroup>
      )}
    </SettingsPageSkeleton>
  );
}
