import { useInfiniteQuery } from "@tanstack/react-query";
import { AnimatedCount } from "@/components/ui/display/animated-count";
import { approvalsQuery } from "@/modules/approvals/api/approvals.api";

export function PendingApprovalsCount() {
  const { data } = useInfiniteQuery(approvalsQuery("pending"));
  const total = data?.pages[0]?.total ?? 0;
  if (total === 0) return null;
  return <AnimatedCount value={total} className="ml-auto text-[11px] text-muted-foreground" />;
}
