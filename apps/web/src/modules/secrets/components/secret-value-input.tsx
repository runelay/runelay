import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { type ComponentProps, type ReactNode, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";

interface SecretValueInputProps extends Omit<ComponentProps<typeof Input>, "type" | "value"> {
  value: string;
  shown?: boolean;
  adornment?: ReactNode;
}

export function SecretValueInput({ value, shown = false, adornment, className, ...props }: SecretValueInputProps) {
  const t = useT();
  const [visible, setVisible] = useState(shown);
  const multiline = value.includes("\n");

  return (
    <div className="relative min-w-0 flex-1">
      <Input
        {...props}
        type={visible && !multiline ? "text" : "password"}
        value={value}
        autoComplete="new-password"
        data-1p-ignore
        data-lpignore="true"
        spellCheck={false}
        className={cn(
          SENSITIVE_CLASS,
          "h-11 sm:h-9",
          value && "pr-11 sm:pr-9",
          value && adornment && "pr-21 sm:pr-19",
          visible && "font-mono",
          className,
        )}
      />
      {value && adornment && (
        <span className="pointer-events-none absolute inset-y-0 right-11 flex items-center sm:right-9">
          {adornment}
        </span>
      )}
      {value && !multiline && (
        <IconAction
          type="button"
          icon={visible ? ViewOffSlashIcon : ViewIcon}
          label={t(visible ? "secrets.form.hideValue" : "secrets.form.showValue")}
          onClick={() => setVisible(!visible)}
          className="absolute top-0 right-0 size-11 text-muted-foreground sm:size-9"
        />
      )}
    </div>
  );
}
