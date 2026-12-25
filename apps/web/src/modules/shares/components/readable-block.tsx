import { cn } from "@/lib/utils";
import type { TextBlock } from "@/modules/shares/utils/readable-text";
import { ReadableLine } from "./readable-line";
import { SharedText } from "./shared-text";

const HEADING_SIZE = ["text-[17px]", "text-base", "text-[15px]"];
const HEADING_TAG = ["h2", "h3", "h4", "h5", "h6"] as const;
const INDENT = 18;

export function ReadableBlock({ block: { kind, text, mark, depth = 0 } }: { block: TextBlock }) {
  if (kind === "rule") return <hr className="my-1 h-px border-0 bg-foreground/10" />;

  if (kind === "heading") {
    const size = HEADING_SIZE[depth - 1] ?? "text-sm";
    const Heading = HEADING_TAG[depth - 1] ?? "h6";
    return (
      <Heading className={cn("mt-2 leading-snug font-semibold tracking-[-0.01em] first:mt-0", size)}>
        <ReadableLine text={text} />
      </Heading>
    );
  }

  if (kind === "code") {
    return (
      <div className="rounded-lg bg-foreground/[0.05] px-3.5 py-3 font-mono text-[12.5px] leading-5">
        {mark && (
          <p className="mb-1.5 text-[11px] text-muted-foreground">
            <SharedText text={mark} />
          </p>
        )}
        <pre className="font-mono whitespace-pre-wrap wrap-anywhere">
          <SharedText text={text} />
        </pre>
      </div>
    );
  }

  if (kind === "item") {
    return (
      <div className="-my-1 flex gap-2" style={{ paddingLeft: depth * INDENT }}>
        <span className="min-w-3.5 shrink-0 text-muted-foreground tabular-nums">
          {mark && /\d/.test(mark) ? mark : "•"}
        </span>
        <p className="min-w-0 whitespace-pre-wrap">
          <ReadableLine text={text} />
        </p>
      </div>
    );
  }

  return (
    <p
      className={cn(
        "whitespace-pre-wrap",
        kind === "quote" && "rounded-lg bg-foreground/[0.03] px-3.5 py-2 text-muted-foreground",
      )}
    >
      <ReadableLine text={text} />
    </p>
  );
}
