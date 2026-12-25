import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";

const LENGTH = 6;
const SLOTS = [0, 1, 2, 3, 4, 5];

const focusOnMount = (node: HTMLInputElement | null) => node?.focus({ preventScroll: true });

interface CodeInputProps {
  value: string;
  label: string;
  invalid?: boolean;
  disabled?: boolean;
  onChange: (code: string) => void;
  onComplete: (code: string) => void;
}

export function CodeInput({ value, label, invalid, disabled, onChange, onComplete }: CodeInputProps) {
  const change = (text: string) => {
    const code = text.replace(/\D/g, "").slice(0, LENGTH);
    onChange(code);
    if (code.length === LENGTH && code !== value) onComplete(code);
  };

  return (
    <div
      className={cn(
        SENSITIVE_CLASS,
        "group relative mx-auto w-fit",
        invalid && "animate-shake",
        disabled && "opacity-60",
      )}
    >
      <div aria-hidden className="flex gap-1.5">
        {SLOTS.map((slot) => (
          <span
            key={slot}
            data-next={slot === Math.min(value.length, LENGTH - 1) || undefined}
            className={cn(
              "flex h-11 w-9 items-center justify-center rounded-lg bg-foreground/[0.06] text-[17px] font-semibold tabular-nums transition-shadow duration-150",
              "group-focus-within:data-next:ring-2 group-focus-within:data-next:ring-ring/50",
              slot === LENGTH / 2 && "ml-2",
              invalid && "ring-2 ring-destructive/60",
            )}
          >
            {value[slot]}
          </span>
        ))}
      </div>
      <input
        ref={focusOnMount}
        value={value}
        onChange={(event) => change(event.target.value)}
        aria-label={label}
        aria-invalid={invalid || undefined}
        readOnly={disabled}
        inputMode="numeric"
        autoComplete="one-time-code"
        className={cn(
          SENSITIVE_CLASS,
          "absolute inset-0 w-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent",
        )}
      />
    </div>
  );
}
