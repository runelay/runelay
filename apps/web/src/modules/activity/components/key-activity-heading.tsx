import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { agentLogo } from "@/modules/activity/utils/agent-logo";
import { ClientLogo } from "@/modules/setup/components/client-logo";

const CRUMB =
  "flex min-h-6 items-center gap-1 rounded-md px-1 text-[12px] font-medium text-muted-foreground transition-colors duration-200 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 pointer-coarse:min-h-11";

interface KeyActivityHeadingProps {
  title: string;
  description: string;
  logo: ReturnType<typeof agentLogo>;
  badge: ReactNode;
  onClear: () => void;
}

export function KeyActivityHeading({ title, description, logo, badge, onClear }: KeyActivityHeadingProps) {
  const t = useT();

  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3">
        <Link to="/api-keys" className={cn(CRUMB, "-ml-1")}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.8} />
          {t("apiKeys.title")}
        </Link>
        <button type="button" onClick={onClear} className={CRUMB}>
          <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={1.8} />
          {t("activity.key.clear")}
        </button>
      </div>
      <div className="flex max-w-full min-w-0 items-center gap-2.5">
        {logo ? (
          <span className="flex size-7.5 shrink-0 items-center justify-center rounded-md bg-foreground/5">
            <ClientLogo logo={logo} className="size-4.5" />
          </span>
        ) : (
          <GlassTile icon={RailKeyIcon} color="gray" size="md" />
        )}
        <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
        {badge}
      </div>
      <p className="text-[13px] text-pretty text-muted-foreground">{description}</p>
    </div>
  );
}
