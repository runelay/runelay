import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { cue } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { IconAction } from "./icon-action";

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  withText?: boolean;
}

export function CopyButton({ value, label, className, withText }: CopyButtonProps) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    cue("success");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  const description = copied ? t("common.actions.copied") : (label ?? t("common.actions.copy"));
  if (withText)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn("min-h-10", className, copied && "text-success")}
        onClick={copy}
        cue={false}
      >
        <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} strokeWidth={1.6} />
        {description}
      </Button>
    );
  return (
    <IconAction
      icon={copied ? Tick02Icon : Copy01Icon}
      label={description}
      onClick={copy}
      cue={false}
      className={cn(className, copied && "text-success not-disabled:hover:text-success")}
    />
  );
}
