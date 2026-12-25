import type { ReactNode } from "react";

interface SecretRequestMetaProps {
  label: string;
  children: ReactNode;
}

export function SecretRequestMeta({ label, children }: SecretRequestMetaProps) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-[13px]">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium">{children}</dd>
    </div>
  );
}
