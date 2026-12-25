import type { TextPart } from "@/lib/visible-text";

export function MarkedParts({ parts }: { parts: TextPart[] }) {
  return parts.map(({ at, text, hidden }) =>
    hidden ? (
      <span
        key={at}
        className="mx-px inline-block rounded bg-warning/25 px-1 font-mono text-[0.8em] leading-[1.35] font-medium text-foreground"
      >
        {text}
      </span>
    ) : (
      text
    ),
  );
}
