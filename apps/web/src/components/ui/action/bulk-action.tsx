import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { type ComponentProps, useRef } from "react";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { Button } from "./button";

interface BulkActionProps extends Omit<ComponentProps<typeof Button>, "children" | "size" | "variant" | "className"> {
  icon: IconSvgElement;
  label: string;
}

export function BulkAction({ icon, label, ...props }: BulkActionProps) {
  const text = useRef<HTMLSpanElement>(null);

  return (
    <Tooltip content={label} hideArrow when={() => (text.current?.offsetWidth ?? 0) <= 1}>
      <Button
        {...props}
        variant="ghost"
        size="sm"
        className="w-9 gap-0 has-[>svg]:px-0 pointer-coarse:h-11 @3xl:w-auto @3xl:gap-1.5 @3xl:has-[>svg]:px-2.5"
      >
        <HugeiconsIcon icon={icon} strokeWidth={1.6} />
        <span ref={text} className="sr-only @3xl:not-sr-only">
          {label}
        </span>
      </Button>
    </Tooltip>
  );
}
