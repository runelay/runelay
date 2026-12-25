import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { Skeleton } from "@/components/ui/display/skeleton";
import { UI_SPRING } from "@/components/ui/display/spring";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { accountSessionsQuery } from "@/modules/protection/api/protection.api";
import { BrowserWindowIcon, MacIcon, SignOutIcon } from "@/modules/protection/constants/protection-icons";
import { useProtectionActions } from "@/modules/protection/hooks/use-protection-actions";
import { describeSession } from "@/modules/protection/utils/describe-session";
import { SettingsAction } from "@/modules/settings/components/settings-action";
import { SettingsConfirm } from "@/modules/settings/components/settings-confirm";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsRow } from "@/modules/settings/components/settings-row";

export function SessionSection() {
  const t = useT();
  const { data, isError } = useQuery(accountSessionsQuery);
  const { signOut, signOutOthers } = useProtectionActions();
  const sessions = data?.items.toSorted((left, right) => Number(right.current) - Number(left.current)) ?? [];

  return (
    <SettingsGroup title={t("protection.sessions.title")}>
      {!data && !isError && <Skeleton className="h-14 rounded-none" />}
      {isError && (
        <p role="alert" className="px-3.5 py-4 text-[13px] text-muted-foreground">
          {t("protection.sessions.loadFailed")}
        </p>
      )}
      <AnimatePresence initial={false}>
        {sessions.map(({ id, current, userAgent, lastUsedAt }) => {
          const { kind, browser, system } = describeSession(userAgent);
          const used = current
            ? t("protection.sessions.usedNow")
            : t("protection.devices.usedAt", { when: formatRelative(lastUsedAt) });
          return (
            <m.div
              key={id}
              exit={{ opacity: 0, height: 0 }}
              transition={{ ...UI_SPRING, mass: 0.7 }}
              className="overflow-hidden"
            >
              <SettingsRow
                icon={kind === "browser" ? BrowserWindowIcon : MacIcon}
                color={current ? "green" : "gray"}
                title={
                  kind === "browser" ? (browser ?? t("protection.sessions.unknown")) : t(`protection.sessions.${kind}`)
                }
                tag={current ? t("protection.sessions.current") : undefined}
                detail={[system, used].filter(Boolean).join(" · ")}
              >
                {!current && (
                  <SettingsAction onClick={() => signOut.mutate(id)}>{t("protection.sessions.signOut")}</SettingsAction>
                )}
              </SettingsRow>
            </m.div>
          );
        })}
      </AnimatePresence>
      {sessions.length > 1 && (
        <SettingsRow
          icon={SignOutIcon}
          color="orange"
          title={t("protection.sessions.othersLabel")}
          detail={t("protection.sessions.others")}
        >
          <SettingsConfirm
            label={t("protection.sessions.signOutOthers")}
            title={t("protection.sessions.othersTitle")}
            description={t("protection.sessions.othersDescription")}
            onConfirm={() => signOutOthers.mutate()}
          />
        </SettingsRow>
      )}
    </SettingsGroup>
  );
}
