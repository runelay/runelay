import { cn } from "@/lib/utils";
import { CARD_BRAND } from "@/modules/secrets/constants/card-brand.constants";
import type { CardBrand } from "@/modules/secrets/utils/card";

interface CardBrandMarkProps {
  brand: CardBrand;
  className?: string;
}

export function CardBrandMark({ brand, className }: CardBrandMarkProps) {
  const { name, fill, mark, size = 9 } = CARD_BRAND[brand];

  return (
    <svg
      viewBox="0 0 32 20"
      width={32}
      height={20}
      role="img"
      aria-label={name}
      className={cn("shrink-0 rounded-[5px] shadow-[inset_0_0_0_0.5px_var(--tile-rim)]", className)}
    >
      <rect width="32" height="20" fill={fill} />
      {brand === "mastercard" ? (
        <g>
          <circle cx="12.8" cy="10" r="5.6" fill="#EB001B" />
          <circle cx="19.2" cy="10" r="5.6" fill="#F79E1B" />
          <path d="M16 5.4a5.6 5.6 0 0 1 0 9.2 5.6 5.6 0 0 1 0-9.2Z" fill="#FF5F00" />
        </g>
      ) : (
        <text
          x="16"
          y="10.4"
          fill="#fff"
          fontFamily="var(--font-sans)"
          fontSize={size}
          fontWeight={700}
          fontStyle={brand === "visa" ? "italic" : undefined}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {mark}
        </text>
      )}
    </svg>
  );
}
