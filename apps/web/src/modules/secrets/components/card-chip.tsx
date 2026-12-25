export function CardChip() {
  return (
    <svg viewBox="0 0 38 29" width={38} height={29} aria-hidden>
      <defs>
        <linearGradient id="card-chip" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--chip-from)" />
          <stop offset="1" stopColor="var(--chip-to)" />
        </linearGradient>
      </defs>
      <rect width="38" height="29" rx="6" fill="url(#card-chip)" />
      <path d="M0 10h12v9H0M38 10H26v9h12M12 0v29M26 0v29" fill="none" stroke="var(--chip-line)" strokeOpacity="0.45" />
    </svg>
  );
}
