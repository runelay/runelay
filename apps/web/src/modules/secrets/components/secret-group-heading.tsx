import type { ReactNode } from "react";

interface SecretGroupHeadingProps {
  label: string;
  action?: ReactNode;
}

export function SecretGroupHeading({ label, action }: SecretGroupHeadingProps) {
  return (
    <div className="flex h-8 items-center justify-between gap-2 pt-1.5 pr-1 pl-2">
      <h2 className="truncate text-[11px] font-medium text-muted-foreground">{label}</h2>
      {action}
    </div>
  );
}
