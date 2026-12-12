import { cn } from "@/lib/utils";

interface FlagCnProps {
  className?: string;
}

const SMALL_STARS = [
  [5.33, 1.2, 23.04],
  [6.4, 2.4, 45.87],
  [6.4, 4.2, 69.95],
  [5.33, 5.4, 20.66],
] as const;

const STAR_PATH = "M0-1 0.588 0.809-0.951-0.309H0.951L-0.588 0.809Z";

export function FlagCn({ className }: FlagCnProps) {
  return (
    <svg
      viewBox="0 0 16 12"
      width={16}
      height={12}
      aria-hidden
      className={cn("shrink-0 overflow-hidden rounded-[3px] shadow-[0_0_0_0.5px_rgb(0_0_0/0.12)]", className)}
    >
      <rect width="16" height="12" fill="#EE1C25" />
      <path d={STAR_PATH} fill="#FFFF00" transform="translate(2.67 3) scale(1.7)" />
      {SMALL_STARS.map(([x, y, angle]) => (
        <path
          key={`${x}-${y}`}
          d={STAR_PATH}
          fill="#FFFF00"
          transform={`translate(${x} ${y}) rotate(${angle}) scale(0.57)`}
        />
      ))}
    </svg>
  );
}
