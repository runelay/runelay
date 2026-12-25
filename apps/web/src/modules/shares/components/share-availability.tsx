import { formatRemaining } from "@/lib/format";
import { useT } from "@/lib/i18n";

export function ShareAvailability({ expiresAt }: { expiresAt: string | null }) {
  const t = useT();
  return (
    <span>
      {expiresAt ? t("shares.page.available", { time: formatRemaining(expiresAt) }) : t("shares.page.unlimited")}
    </span>
  );
}
