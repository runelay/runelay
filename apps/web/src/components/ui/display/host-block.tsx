import { VisibleText } from "./visible-text";

interface HostBlockProps {
  label: string;
  host: string;
  note?: string | null;
}

export function HostBlock({ label, host, note }: HostBlockProps) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-xl bg-warning/10 px-4 py-3 text-center">
      <span className="text-[12px] leading-4 text-muted-foreground">{label}</span>
      <span dir="ltr" className="font-mono text-[15px] leading-snug font-semibold wrap-anywhere">
        <VisibleText text={host} />
      </span>
      {note && <span className="mt-1 text-[12px] leading-4 text-pretty">{note}</span>}
    </div>
  );
}
