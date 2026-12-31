import type { ReactNode } from "react";

interface ContextHeaderProps {
  title: string;
  count: ReactNode;
  children: ReactNode;
}

export function ContextHeader({ title, count, children }: ContextHeaderProps) {
  return (
    <header className="flex min-h-9 items-center gap-2">
      <div className="flex min-w-0 flex-1 items-baseline gap-2">
        <h1 className="truncate text-lg font-semibold tracking-[-0.01em]">{title}</h1>
        {count}
      </div>
      <div className="flex shrink-0 items-center gap-2 max-lg:-my-1">{children}</div>
    </header>
  );
}
