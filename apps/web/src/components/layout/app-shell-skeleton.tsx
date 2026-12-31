import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { readStorage } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { LeafSkeleton } from "./leaf-skeleton";
import { COLLAPSED_GAP, COLLAPSED_KEY, PANEL_WIDTH } from "./panel.constants";

const ITEMS = [0, 1, 2, 3, 4];

export function AppShellSkeleton() {
  const collapsed = readStorage(COLLAPSED_KEY) === "true";

  return (
    <SkeletonScreen className="flex min-h-dvh flex-col bg-panel lg:flex-row">
      <div className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-border/60 bg-rail py-3 mac-window:border-r-0 mac-window:bg-panel mac-window:pt-12 lg:flex">
        <Skeleton className="mb-3 size-9 rounded-lg bg-sidebar-active" />
        {ITEMS.map((item) => (
          <Skeleton key={item} className="size-8 rounded-lg bg-sidebar-active" />
        ))}
      </div>
      <div
        style={{ width: collapsed ? COLLAPSED_GAP : PANEL_WIDTH }}
        className="hidden shrink-0 overflow-hidden mac-window:pt-9 mac-window:pb-2 lg:block"
      >
        {!collapsed && (
          <div className="flex h-full flex-col gap-3 px-4 py-3 mac-window:rounded-l-xl mac-window:bg-background">
            <Skeleton className="mb-3 h-8 rounded-lg bg-sidebar-active" />
            {ITEMS.map((item) => (
              <Skeleton key={item} className="h-5 bg-sidebar-active" />
            ))}
          </div>
        )}
      </div>
      <div aria-hidden className="mac-window:compact-titlebar lg:hidden" />
      <div className="flex items-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 lg:hidden">
        <Skeleton className="my-0.5 h-7 w-28 bg-sidebar-active" />
      </div>
      <main
        className={cn(
          "min-w-0 flex-1 bg-background shadow-sm has-[[data-full-bleed=graph]]:flex has-[[data-full-bleed=graph]]:flex-col max-lg:rounded-t-xl lg:my-2 lg:mr-2 lg:rounded-xl mac-window:lg:mt-9 mac-window:lg:shadow-none",
          !collapsed && "mac-window:lg:rounded-l-none",
        )}
      >
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8 has-[[data-full-bleed=graph]]:flex has-[[data-full-bleed=graph]]:flex-1 has-[[data-full-bleed=graph]]:flex-col has-[[data-full-bleed]]:max-w-none has-[[data-full-bleed]]:p-0!">
          <LeafSkeleton within="/_app" />
        </div>
      </main>
    </SkeletonScreen>
  );
}
