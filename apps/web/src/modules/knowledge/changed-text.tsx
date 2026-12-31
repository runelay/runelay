import { cn } from "@/lib/utils";
import { wordChanges } from "./proposal-diff";

interface ChangedTextProps {
  line: string;
  peer?: string;
  removed: boolean;
}

export function ChangedText({ line, peer, removed }: ChangedTextProps) {
  if (!peer || line.length + peer.length >= 6000) return <span>{line}</span>;
  return (
    <span>
      {wordChanges(line, peer, removed).map((part) =>
        part.changed ? (
          <span
            key={part.offset}
            className={cn("rounded-[3px] font-medium", removed ? "bg-destructive/25" : "bg-success/25")}
          >
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </span>
  );
}
