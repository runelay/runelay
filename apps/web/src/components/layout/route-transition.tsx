import { Outlet, useRouterState } from "@tanstack/react-router";
import { m } from "motion/react";
import { Suspense } from "react";
import { LeafSkeleton } from "./leaf-skeleton";

export function RouteTransition({ mobile = false }: { mobile?: boolean }) {
  const pathname = useRouterState({ select: (state) => state.matches.at(-1)?.pathname });

  return (
    <m.div
      key={pathname}
      initial={mobile ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-6 pb-[calc(1.5rem+var(--island-space,0px)+var(--nav-space,0px))] sm:px-6 lg:px-8 lg:pt-8 lg:pb-[calc(2rem+var(--island-space,0px))] has-[[data-full-bleed=graph]]:min-h-0 has-[[data-full-bleed=graph]]:flex-1 has-[[data-full-bleed]]:max-w-none has-[[data-full-bleed]]:p-0!"
    >
      <Suspense fallback={<LeafSkeleton within="/_app" />}>
        <Outlet />
      </Suspense>
    </m.div>
  );
}
