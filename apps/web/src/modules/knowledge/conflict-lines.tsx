import { memo } from "react";
import { cn } from "@/lib/utils";
import { ChangedText } from "./changed-text";

interface ConflictLinesProps {
  lines: string[];
  peers: string[];
  removed: boolean;
  plain: boolean;
  faded: boolean;
}

export const ConflictLines = memo(function ConflictLines({ lines, peers, removed, plain, faded }: ConflictLinesProps) {
  const sign = removed ? "−" : "+";
  const surface = cn(
    "transition-opacity duration-200",
    removed ? "bg-destructive/10" : "bg-success/10",
    faded && "opacity-35",
  );
  if (plain && lines.length)
    return <div className={cn(surface, "px-3 py-1")}>{lines.map((line) => `${sign}  ${line}`).join("\n")}</div>;
  const rows = lines.map((line, number) => ({ line, number, peer: peers[number] }));
  const missing = plain ? 1 : Math.max(0, peers.length - lines.length);
  return (
    <>
      {rows.map(({ line, number, peer }) => (
        <div key={number} className={cn(surface, "grid grid-cols-[2.625rem_minmax(0,1fr)] py-0.5 pr-3")}>
          <span
            aria-hidden
            className={cn("text-center font-mono font-bold select-none", removed ? "text-destructive" : "text-success")}
          >
            {sign}
          </span>
          <ChangedText line={line} peer={peer} removed={removed} />
        </div>
      ))}
      {missing > 0 && (
        <div aria-hidden className="hidden bg-muted/40 sm:block" style={{ gridRow: `span ${missing}` }} />
      )}
    </>
  );
});
