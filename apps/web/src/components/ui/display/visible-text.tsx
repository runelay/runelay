import { splitHidden } from "@/lib/visible-text";

interface VisibleTextProps {
  text: string;
  keep?: string;
}

export function VisibleText({ text, keep }: VisibleTextProps) {
  return splitHidden(text, keep).map(({ at, text: part, hidden }) =>
    hidden ? (
      <span
        key={at}
        className="mx-px inline-block rounded bg-warning/25 px-1 font-mono text-[0.8em] leading-[1.35] font-medium text-foreground"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}
