import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";

export function SkillTemplate({ onUse }: { onUse: (body: string) => void }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button
        type="button"
        size="sm"
        variant="glass"
        className="max-sm:min-h-11"
        onClick={() => onUse(t("knowledge.templateText"))}
      >
        {t("knowledge.template")}
      </Button>
      <p className="min-w-0 flex-1 basis-52 text-xs text-muted-foreground">{t("knowledge.templateHint")}</p>
    </div>
  );
}
