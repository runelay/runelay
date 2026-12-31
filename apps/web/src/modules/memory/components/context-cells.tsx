import type { ReactNode } from "react";

interface ContextCellsProps {
  name: ReactNode;
  description: ReactNode;
  folder?: ReactNode;
  updatedAt: ReactNode;
}

export function ContextCells({ name, description, folder, updatedAt }: ContextCellsProps) {
  return (
    <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 @[36rem]:grid-cols-[minmax(0,1fr)_8.5rem_7rem]">
      <span className="flex min-w-0 items-center gap-1.5 text-[14px] font-medium text-foreground">{name}</span>
      <span className="flex justify-end text-[12px] text-muted-foreground tabular-nums @[36rem]:col-start-3 @[36rem]:row-span-2 @[36rem]:row-start-1">
        {updatedAt}
      </span>
      <span className="col-span-2 min-w-0 text-[13px] text-muted-foreground @[36rem]:col-span-1 @[36rem]:col-start-1 @[36rem]:row-start-2">
        {description}
      </span>
      <span className="col-span-2 flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground empty:hidden @[36rem]:col-span-1 @[36rem]:col-start-2 @[36rem]:row-span-2 @[36rem]:row-start-1">
        {folder}
      </span>
    </span>
  );
}
