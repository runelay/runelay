import { cn } from "@/lib/utils";

interface MemoryFolderBranchProps {
  last: boolean;
}

export function MemoryFolderBranch({ last }: MemoryFolderBranchProps) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-5 w-3 text-muted-foreground/40">
      <span className="absolute top-0 left-0 h-1/2 w-full rounded-bl-md border-current border-b border-l" />
      <span className={cn("absolute inset-y-0 left-0 border-current border-l", last && "hidden")} />
    </span>
  );
}
