import { Clock01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

interface ShareHeroProps {
  tile: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  availability?: ReactNode;
}

export function ShareHero({ tile, title, description, availability }: ShareHeroProps) {
  return (
    <header className="flex max-w-105 flex-col items-center text-center">
      {tile}
      <h1 className="mt-5.5 text-2xl leading-[1.2] font-semibold tracking-[-0.025em] text-balance wrap-anywhere">
        {title}
      </h1>
      {description && <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{description}</p>}
      {availability && (
        <p className="mt-4 flex items-center gap-1.5 rounded-full bg-foreground/[0.055] py-1 pr-3 pl-2 text-[12.5px] text-foreground/75">
          <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={1.6} className="shrink-0" />
          {availability}
        </p>
      )}
    </header>
  );
}
