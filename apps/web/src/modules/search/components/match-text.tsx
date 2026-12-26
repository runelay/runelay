export function MatchText({ text }: { text: string }) {
  let offset = 0;
  return text.split("\u001f").map((part, index) => {
    offset += part.length + 1;
    return index % 2 === 1 ? (
      <mark key={offset} className="rounded-[3px] bg-warning/30 font-medium text-foreground">
        {part}
      </mark>
    ) : (
      part
    );
  });
}
