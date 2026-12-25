import type { ComponentProps } from "react";
import { trackSkeleton } from "./skeleton-fade";

export function SkeletonScreen(props: ComponentProps<"div">) {
  return <div ref={trackSkeleton} aria-busy="true" {...props} />;
}
