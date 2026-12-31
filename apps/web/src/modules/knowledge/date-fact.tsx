import { formatDate, formatDateTime } from "@/lib/format";
import { DetailFact } from "./detail-fact";

interface DateFactProps {
  label: string;
  at: string;
  note?: string;
}

export function DateFact({ label, at, note }: DateFactProps) {
  return (
    <DetailFact label={label}>
      <span className="truncate" title={[formatDateTime(at), note].filter(Boolean).join(" · ")}>
        <time dateTime={at}>{formatDate(at)}</time>
        {note && ` · ${note}`}
      </span>
    </DetailFact>
  );
}
