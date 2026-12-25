import { Link, type LinkOptions } from "@tanstack/react-router";
import { m } from "motion/react";
import type { MouseEvent, ReactNode } from "react";
import { AnimatedCount } from "@/components/ui/display/animated-count";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";

interface SecretNavLinkProps {
  link: LinkOptions;
  icon: ReactNode;
  label: string;
  count?: number;
  active: boolean;
  scope: string;
  withMenu?: boolean;
  onNavigate?: () => void;
  onContextMenu?: (event: MouseEvent) => void;
}

export function SecretNavLink({
  link,
  icon,
  label,
  count,
  active,
  scope,
  withMenu = false,
  onNavigate,
  onContextMenu,
}: SecretNavLinkProps) {
  return (
    <Link
      {...link}
      onClick={onNavigate}
      onContextMenu={onContextMenu}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors duration-200 lg:min-h-8",
        active ? "text-foreground" : "text-panel-item hover:bg-sidebar-active hover:text-foreground",
      )}
    >
      {active && (
        <m.span
          layoutId={`${scope}-secrets-active`}
          transition={UI_SPRING}
          className="absolute inset-0 rounded-md bg-sidebar-active"
        />
      )}
      <span
        className={cn(
          "relative flex size-5 shrink-0 items-center justify-center transition-colors duration-200",
          !active && "text-muted-foreground",
        )}
      >
        {icon}
      </span>
      <span className="relative min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span
          className={cn(
            "relative text-[11px] text-muted-foreground tabular-nums transition-opacity duration-200",
            withMenu &&
              "group-hover:opacity-0 group-has-[:focus-visible]:opacity-0 group-has-[[data-state=open]]:opacity-0 [@media(hover:none)]:mr-7",
          )}
        >
          <AnimatedCount value={count} />
        </span>
      )}
    </Link>
  );
}
