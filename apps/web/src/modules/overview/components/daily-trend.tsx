import { useState } from "react";
import { formatDay } from "@/lib/format";
import { AreaSparkline } from "./area-sparkline";
import { ChartTooltip } from "./chart-tooltip";

interface DailyTrendProps {
  daily: { day: string; count: number }[];
  color: string;
  label: string;
  describe: (count: number) => string;
}

export function DailyTrend({ daily, color, label, describe }: DailyTrendProps) {
  const last = daily.length - 1;
  const [selected, setSelected] = useState(last);
  const [active, setActive] = useState(false);
  const index = Math.min(selected, last);
  const point = daily[index];
  if (!point) return null;
  const date = formatDay(point.day);
  const count = describe(point.count);
  const x = index / Math.max(1, last);
  const select = (value: number) => {
    setSelected(value);
    setActive(true);
  };

  return (
    <div className="relative mt-auto h-16 rounded-sm has-focus-visible:ring-2 has-focus-visible:ring-ring/40">
      <AreaSparkline values={daily.map(({ count }) => count)} color={color} label={label} />
      {active && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-px opacity-60"
          style={{ left: `${x * 100}%`, backgroundColor: color }}
        />
      )}
      <input
        type="range"
        min={0}
        max={last}
        value={index}
        aria-label={label}
        aria-valuetext={`${date} · ${count}`}
        className="absolute inset-0 size-full cursor-crosshair touch-pan-y opacity-0"
        onChange={(event) => select(Number(event.currentTarget.value))}
        onPointerMove={(event) => {
          const { left, width } = event.currentTarget.getBoundingClientRect();
          if (width) select(Math.round(Math.max(0, Math.min(1, (event.clientX - left) / width)) * last));
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse" && !event.currentTarget.matches(":focus-visible")) setActive(false);
        }}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setActive(false);
        }}
      />
      <ChartTooltip anchor={active ? { x: Math.max(0.25, Math.min(0.75, x)), y: 1 } : null}>
        <span className="flex flex-col tabular-nums">
          <span className="text-[13px] font-semibold">{count}</span>
          <span className="text-background/70">{date}</span>
        </span>
      </ChartTooltip>
    </div>
  );
}
