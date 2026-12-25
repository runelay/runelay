import type { SharePayload } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { meQuery } from "@/modules/auth/api/session.api";
import { saveSharedSecret } from "@/modules/shares/utils/save-shared";

const ACTION =
  "inline-flex min-h-11 items-center px-1 font-medium text-foreground outline-none rounded-md underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60 sm:min-h-8";

export function SaveSharedSecret({ payload }: { payload: SharePayload<"secret"> }) {
  const t = useT();
  const { data: me } = useQuery({ ...meQuery, refetchOnWindowFocus: false });
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  if (!me) return null;

  const save = () => {
    setSaving(true);
    saveSharedSecret(payload, window.location.host)
      .then(setSavedId, (error) => toast(translateError(error), "error"))
      .finally(() => setSaving(false));
  };

  return (
    <m.p
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={UI_SPRING}
      role="status"
      className="mt-3 flex flex-wrap items-center justify-center gap-x-1 text-[13px] text-muted-foreground sm:mt-4"
    >
      {t(savedId ? "shares.page.saved" : "shares.page.saveQuestion")}
      {savedId ? (
        <a href={`/secrets?item=${encodeURIComponent(savedId)}`} className={ACTION}>
          {t("shares.page.openSaved")}
        </a>
      ) : (
        <button type="button" data-sound="tap" disabled={saving} onClick={save} className={ACTION}>
          {t(saving ? "shares.page.saving" : "shares.page.save")}
        </button>
      )}
    </m.p>
  );
}
