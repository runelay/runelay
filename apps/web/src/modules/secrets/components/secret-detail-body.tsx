import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import type { ReactNode } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { IconBone } from "@/components/ui/display/icon-bone";
import { useT } from "@/lib/i18n";

interface SecretDetailBodyProps {
  tile: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}

export function SecretDetailBody({ tile, title, subtitle, actions, onBack, children }: SecretDetailBodyProps) {
  const t = useT();

  return (
    <article className="flex min-h-full w-full flex-col px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-5 lg:pt-5">
      <header className="flex items-center gap-3 pb-4.5 lg:gap-3.5">
        {onBack ? (
          <IconAction
            icon={ArrowLeft02Icon}
            label={t("secrets.detail.back")}
            onClick={onBack}
            className="-mr-2 -ml-3 size-11 text-foreground lg:hidden"
          />
        ) : (
          <IconBone className="-mr-2 -ml-3 size-11 lg:hidden" />
        )}
        {tile}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-6 font-semibold tracking-[-0.015em] wrap-anywhere">{title}</h2>
          <p className="text-[13px] leading-[18px] wrap-anywhere text-muted-foreground">{subtitle}</p>
        </div>
        {actions}
      </header>
      <div className="flex flex-1 flex-col gap-3">{children}</div>
    </article>
  );
}
