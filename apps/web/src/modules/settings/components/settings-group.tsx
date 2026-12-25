import type { ReactNode } from "react";
import { SecretBox } from "@/modules/secrets/components/secret-box";

interface SettingsGroupProps {
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function SettingsGroup({ title, footer, children }: SettingsGroupProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-medium text-muted-foreground">{title}</h2>
      <SecretBox>{children}</SecretBox>
      {footer && <div className="text-xs text-pretty text-muted-foreground">{footer}</div>}
    </section>
  );
}
