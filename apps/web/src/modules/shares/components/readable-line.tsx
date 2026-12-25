import { textRuns } from "@/modules/shares/utils/readable-text";
import { SharedText } from "./shared-text";

export function ReadableLine({ text }: { text: string }) {
  return textRuns(text).map(({ at, kind, text: content, address }) => {
    if (kind === "plain") return <SharedText key={at} text={content} />;
    if (kind === "code") {
      return (
        <code key={at} className="rounded-sm bg-foreground/[0.07] px-1 py-0.5 font-mono text-[0.88em]">
          <SharedText text={content} />
        </code>
      );
    }
    if (kind === "strong") {
      return (
        <strong key={at} className="font-semibold">
          <SharedText text={content} />
        </strong>
      );
    }
    return (
      <span key={at}>
        {content !== address && <SharedText text={content} />}
        {content && content !== address && " "}
        <span className="font-mono text-[0.88em] text-muted-foreground">
          <SharedText text={content === address ? content : `(${address})`} />
        </span>
      </span>
    );
  });
}
