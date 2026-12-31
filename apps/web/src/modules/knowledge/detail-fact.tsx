import type { ReactNode } from "react";
import { InfoTip } from "@/components/ui/form/info-tip";

export const FACT_ACTION =
  "-ml-2 min-w-0 max-w-[calc(100%+0.5rem)] justify-start px-2 text-foreground has-[>svg]:px-2 max-sm:h-11";

interface DetailFactProps {
  label: string;
  hint?: string;
  children: ReactNode;
}

export function DetailFact({ label, hint, children }: DetailFactProps) {
  return (
    <div className="grid min-h-11 grid-cols-[6.75rem_minmax(0,1fr)] items-center gap-x-2 sm:min-h-8">
      <dt className="flex min-w-0 items-center gap-1 text-muted-foreground">
        <span className="truncate" title={label}>
          {label}
        </span>
        {hint && <InfoTip content={hint} />}
      </dt>
      <dd className="flex min-w-0 items-center gap-1.5">{children}</dd>
    </div>
  );
}
