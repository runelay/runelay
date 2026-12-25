import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { createElement, useId } from "react";
import type { MaskedIcon, NavGlyph as NavGlyphData } from "./nav.types";

const draw = (icon: IconSvgElement) =>
  icon.map(([tag, { key, ...attributes }]) => createElement(tag, { ...attributes, key }));

const isMasked = (icon: NavGlyphData): icon is MaskedIcon => "shape" in icon;

export function NavGlyph({ icon, size }: { icon: NavGlyphData; size: number }) {
  const id = useId();
  if (!isMasked(icon)) return <HugeiconsIcon icon={icon} size={size} />;

  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none">
      <mask id={id}>
        <rect width="24" height="24" fill="white" />
        {draw(icon.cut)}
      </mask>
      <g mask={`url(#${id})`}>{draw(icon.shape)}</g>
      {draw(icon.rest)}
    </svg>
  );
}
