import { avatarGradient } from "@/lib/avatar-gradient";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { agentLogo } from "@/modules/activity/utils/agent-logo";
import { ClientLogo } from "@/modules/setup/components/client-logo";

interface AgentChipProps {
  name: string;
  seed: string;
  muted?: boolean;
  hideName?: boolean;
  revoked?: boolean;
}

export function AgentChip({ name, seed, muted = false, hideName = false, revoked = false }: AgentChipProps) {
  const t = useT();
  const logo = muted ? null : agentLogo(name);

  return (
    <span className="inline-flex max-w-full items-center gap-1.5 text-[12px] text-muted-foreground">
      {logo ? (
        <ClientLogo logo={logo} />
      ) : (
        <span
          aria-hidden
          className={cn("size-3.5 shrink-0 rounded-full", muted ? "bg-muted-foreground/30" : avatarGradient(seed))}
        />
      )}
      {!hideName && <span className="truncate">{name}</span>}
      {revoked && (
        <span className="shrink-0 rounded-md bg-muted px-1.5 py-px text-[10.5px] font-medium">
          {t("activity.list.revoked")}
        </span>
      )}
    </span>
  );
}
