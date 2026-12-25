import { useQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { meQuery } from "@/modules/auth/api/session.api";
import { SAVE_PERMISSION } from "@/modules/shares/constants/share-kind.constants";
import { TEXT_ACTION } from "@/modules/shares/constants/text-action.constants";
import { savedPath, saveShared } from "@/modules/shares/utils/save-shared";
import type { SharedItem } from "@/modules/shares/utils/shared-item";
import { updateSkill } from "@/modules/skills/api/skills.api";
import { SaveElsewhere } from "./save-elsewhere";

interface SaveSharedProps {
  item: SharedItem;
  oneTime: boolean;
}

export function SaveShared({ item, oneTime }: SaveSharedProps) {
  const t = useT();
  const { data: me, isPending } = useQuery({ ...meQuery, refetchOnWindowFocus: false });
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const { kind } = item;
  const permission = SAVE_PERMISSION[kind];

  if (isPending) return null;
  if (!me) return oneTime ? null : <SaveElsewhere kind={kind} readFirst={kind === "skill"} />;
  if (permission && !me.organization.permissions.includes(permission)) return null;

  const run = (work: Promise<void>) => {
    setBusy(true);
    work.catch((error) => toast(translateError(error), "error")).finally(() => setBusy(false));
  };

  const save = () => run(saveShared(item, window.location.host).then(setSavedId));

  const enable = (slug: string) => run(updateSkill(slug, { enabled: true }).then(() => setEnabled(true)));

  const question = kind === "skill" ? "shares.page.readFirst" : "shares.page.saveQuestion";
  const message = enabled ? "shares.page.enabled" : savedId ? (`shares.page.saved.${kind}` as const) : question;

  return (
    <m.p
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={UI_SPRING}
      role="status"
      className="mt-3 flex flex-wrap items-center justify-center gap-x-1 text-[13px] text-muted-foreground sm:mt-4"
    >
      {t(message)}
      {!savedId && (
        <button type="button" data-sound="tap" disabled={busy} onClick={save} className={TEXT_ACTION}>
          {t(busy ? "shares.page.saving" : `shares.page.save.${kind}`)}
        </button>
      )}
      {savedId && kind === "skill" && !enabled && (
        <button
          type="button"
          data-sound="toggle"
          disabled={busy}
          onClick={() => enable(savedId)}
          className={TEXT_ACTION}
        >
          {t("shares.page.enable")}
        </button>
      )}
      {savedId && (
        <a href={savedPath(kind, savedId)} className={TEXT_ACTION}>
          {t("shares.page.openSaved")}
        </a>
      )}
    </m.p>
  );
}
