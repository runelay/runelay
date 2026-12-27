import { type ReactNode, useId, useState } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ShowMoreButton } from "./show-more-button";

const LIMIT = 440;
const SLACK = 80;

export function Clamped({ children }: { children: ReactNode }) {
  const t = useT();
  const contentId = useId();
  const [full, setFull] = useState(false);
  const [long, setLong] = useState(false);
  const cut = long && !full;

  const measure = (node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setLong(entry.contentRect.height > LIMIT + SLACK);
    });
    observer.observe(node);
    return () => observer.disconnect();
  };

  return (
    <div>
      <div
        id={contentId}
        style={full ? undefined : { maxHeight: long ? LIMIT : LIMIT + SLACK }}
        className={cn("overflow-hidden", cut && "[mask-image:linear-gradient(to_bottom,black_70%,transparent)]")}
      >
        <div ref={measure}>{children}</div>
      </div>
      {long && (
        <ShowMoreButton
          expanded={full}
          controls={contentId}
          moreLabel={t("shares.content.showAll")}
          onChange={setFull}
          className="mt-2 bg-foreground/[0.06]"
        />
      )}
    </div>
  );
}
