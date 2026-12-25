import { readableBlocks } from "@/modules/shares/utils/readable-text";
import { ReadableBlock } from "./readable-block";
import { SharedText } from "./shared-text";

const BLOCKS_MAX = 4_000;

export function ReadableText({ text }: { text: string }) {
  const blocks = readableBlocks(text);

  if (blocks.length > BLOCKS_MAX) {
    return (
      <div className="font-mono text-[12.5px] leading-5 whitespace-pre-wrap wrap-anywhere">
        <SharedText text={text} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 text-sm leading-6 wrap-anywhere">
      {blocks.map((block) => (
        <ReadableBlock key={block.at} block={block} />
      ))}
    </div>
  );
}
