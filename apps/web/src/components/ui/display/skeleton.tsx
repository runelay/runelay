import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const SHIMMER =
  "after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-foreground/7 after:to-transparent motion-reduce:after:hidden";

export function Skeleton({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="skeleton"
      className={cn("relative block overflow-hidden rounded-md bg-foreground/[0.07]", SHIMMER, className)}
      {...props}
    />
  );
}
