import { Skeleton } from "@/components/ui/display/skeleton";

const ROWS = ["owner", "admin", "member", "viewer"];

const GROUPS = ["team", "connections", "context"];

export function RolesSkeleton() {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[288px_minmax(0,1fr)]">
        <div className="flex flex-col gap-px">
          {ROWS.map((row) => (
            <div key={row} className="flex items-center h-13 gap-2.5 px-2 sm:h-11">
              <Skeleton className="size-7.5 rounded-md" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-36" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 lg:pl-5">
          <div className="flex items-center gap-3.5">
            <Skeleton className="size-13 rounded-xl" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-56" />
            </div>
          </div>
          {GROUPS.map((group) => (
            <Skeleton key={group} className="h-24 rounded-xl" />
          ))}
        </div>
      </div>
    </section>
  );
}
