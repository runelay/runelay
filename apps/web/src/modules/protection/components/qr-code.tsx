import { qrCode } from "@/lib/qr-code";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";

const QUIET = 3;

export function QrCode({ value, label }: { value: string; label: string }) {
  const modules = qrCode(value);
  const size = modules.length + QUIET * 2;
  const path = modules
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + QUIET} ${y + QUIET}h1v1h-1z` : "")))
    .join("");

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={cn(
        SENSITIVE_CLASS,
        "size-48 shrink-0 rounded-xl [@media(max-height:640px)]:size-40 bg-(--qr-paper) fill-(--qr-ink) shadow-xs",
      )}
    >
      <path d={path} />
    </svg>
  );
}
