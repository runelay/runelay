import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/action/button";
import { FadeIn } from "@/components/ui/display/fade-in";
import { useT } from "@/lib/i18n";

interface SecretEmptyProps {
  icon: ReactNode;
  title: string;
  description: string;
  onCreate?: () => void;
  action?: ReactNode;
}

export function SecretEmpty({ icon, title, description, onCreate, action }: SecretEmptyProps) {
  const t = useT();

  return (
    <FadeIn className="m-auto flex max-w-sm flex-col items-center gap-4 px-6 py-10 text-center">
      {icon}
      <div className="flex flex-col gap-1">
        <h1 className="text-[15px] font-semibold text-balance">{title}</h1>
        <p className="text-[13px] text-pretty text-muted-foreground">{description}</p>
      </div>
      {onCreate && (
        <Button onClick={onCreate} className="h-11 sm:h-8">
          <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
          {t("secrets.newSecret")}
        </Button>
      )}
      {action}
    </FadeIn>
  );
}
