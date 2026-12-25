import type { ReactNode } from "react";

export function SecretBox({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden empty:hidden rounded-xl bg-muted/60 dark:bg-card [&>*+*]:hairline-t">
      {children}
    </div>
  );
}
