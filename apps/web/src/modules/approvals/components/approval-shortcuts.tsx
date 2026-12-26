import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";

const SHORTCUT =
  "flex items-center gap-1.5 rounded-md outline-none transition-colors duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 max-sm:min-h-11";

export function ApprovalShortcuts() {
  const t = useT();

  return (
    <nav
      aria-label={t("approvals.shortcuts")}
      className="flex w-fit items-center gap-4 text-[13px] text-muted-foreground"
    >
      <Link to="/settings/policies" search={{ tab: "requests" }} className={SHORTCUT}>
        <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.8} />
        {t("approvals.tabs.pending")}
      </Link>
      <Link to="/settings/policies" search={{ tab: "requests", status: "history" }} className={SHORTCUT}>
        {t("approvals.tabs.history")}
      </Link>
    </nav>
  );
}
