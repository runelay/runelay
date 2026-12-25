import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LIMIT = 440;
const SLACK = 80;

export function Clamped({ children }: { children: ReactNode }) {
  const t = useT();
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
        style={full ? undefined : { maxHeight: long ? LIMIT : LIMIT + SLACK }}
        className={cn("overflow-hidden", cut && "[mask-image:linear-gradient(to_bottom,black_70%,transparent)]")}
      >
        <div ref={measure}>{children}</div>
      </div>
      {cut && (
        <Button
          variant="ghost"
          onClick={() => setFull(true)}
          className="mt-2 h-11 w-full bg-foreground/[0.06] text-foreground sm:h-9"
        >
          {t("shares.content.showAll")}
          <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={1.8} />
        </Button>
      )}
    </div>
  );
}
