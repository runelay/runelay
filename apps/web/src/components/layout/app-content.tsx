import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import { type ActionTarget, MobileActionTarget } from "./mobile-create-button";
import { MobileNavigation } from "./mobile-navigation";
import { RouteTransition } from "./route-transition";

interface AppContentProps {
  mobile: boolean;
  collapsed: boolean;
  organizationId: string;
  children?: ReactNode;
}

export function AppContent({ mobile, collapsed, organizationId, children }: AppContentProps) {
  const [target, setTarget] = useState<ActionTarget | null>(null);

  return (
    <>
      <main
        className={cn(
          "flex min-w-0 flex-1 flex-col bg-background shadow-sm max-lg:rounded-t-xl lg:my-2 lg:mr-2 lg:rounded-xl mac-window:lg:mt-9 mac-window:lg:overflow-y-auto mac-window:lg:shadow-none",
          !collapsed && "mac-window:lg:rounded-l-none",
        )}
      >
        <MobileActionTarget value={mobile ? target : undefined}>
          <RouteTransition mobile={mobile} />
        </MobileActionTarget>
        {children}
      </main>

      {mobile && <MobileNavigation key={organizationId} actionRef={setTarget} />}
    </>
  );
}
