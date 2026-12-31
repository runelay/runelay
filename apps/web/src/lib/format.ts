import { getLocale, type Locale } from "@/lib/i18n/locale";

const formatters = <T>(create: (locale: Locale) => T) => {
  const cache = new Map<Locale, T>();
  return () => {
    const locale = getLocale();
    const cached = cache.get(locale);
    if (cached) return cached;
    const created = create(locale);
    cache.set(locale, created);
    return created;
  };
};

const dateFormat = formatters(
  (locale) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }),
);
const dayFormat = formatters(
  (locale) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", timeZone: "UTC" }),
);
const monthDayFormat = formatters((locale) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short" }));
const monthYearFormat = formatters((locale) => new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }));
const dateTimeFormat = formatters(
  (locale) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
);
const timeFormat = formatters((locale) => new Intl.DateTimeFormat(locale, { timeStyle: "short" }));
const shortDateTimeFormat = formatters(
  (locale) => new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "medium" }),
);
const numberFormat = formatters((locale) => new Intl.NumberFormat(locale));
const compactFormat = formatters(
  (locale) => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }),
);
const secondsFormat = formatters(
  (locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
);
const percentFormat = formatters(
  (locale) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }),
);
const bytesFormat = formatters((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
const listFormat = formatters((locale) => new Intl.ListFormat(locale, { type: "conjunction" }));
const relativeFormat = formatters((locale) => new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }));

const unitFormats = {
  minute: formatters((locale) => new Intl.NumberFormat(locale, { style: "unit", unit: "minute", unitDisplay: "long" })),
  hour: formatters((locale) => new Intl.NumberFormat(locale, { style: "unit", unit: "hour", unitDisplay: "long" })),
  day: formatters((locale) => new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" })),
};

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

export const formatDate = (value: string | null) => (value ? dateFormat().format(new Date(value)) : "–");

export const formatDay = (value: string) => dayFormat().format(new Date(value));

const YEAR_MS = 365 * 86_400_000;

export const formatCompactDate = (value: string, now = Date.now()) =>
  (now - Date.parse(value) < YEAR_MS ? monthDayFormat() : monthYearFormat()).format(new Date(value));

export const formatDateTime = (value: string) => dateTimeFormat().format(new Date(value));

export const formatTime = (value: string) => timeFormat().format(new Date(value));

export const formatShortDateTime = (value: string) => shortDateTimeFormat().format(new Date(value));

export const formatNumber = (value: number) => numberFormat().format(value);

export const formatCompact = (value: number) =>
  value < 10_000 ? numberFormat().format(value) : compactFormat().format(value);

export const formatList = (items: string[]) => listFormat().format(items);

export const formatPercent = (fraction: number) => percentFormat().format(fraction);

export const formatDuration = (milliseconds: number) =>
  milliseconds < 1000
    ? `${formatNumber(Math.round(milliseconds))} ms`
    : `${secondsFormat().format(milliseconds / 1000)} s`;

export const formatRelative = (value: string) => {
  const elapsed = new Date(value).getTime() - Date.now();
  const unit = RELATIVE_UNITS.find(([, size]) => Math.abs(elapsed) >= size);
  return unit ? relativeFormat().format(Math.round(elapsed / unit[1]), unit[0]) : relativeFormat().format(0, "second");
};

const RECENT_MS = 30 * 86_400_000;

export const formatAge = (value: string, now = Date.now()) =>
  now - Date.parse(value) < RECENT_MS ? formatRelative(value) : formatDate(value);

const startOfDay = (value: number) => new Date(value).setHours(0, 0, 0, 0);

export const formatDayHeading = (value: string, now = Date.now()) => {
  const days = Math.round((startOfDay(Date.parse(value)) - startOfDay(now)) / 86_400_000);
  if (days < -1 || days > 0) return formatDate(value);
  const name = relativeFormat().format(days, "day");
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
};

export const formatRemaining = (until: string, now = Date.now()) => {
  const minutes = Math.max(1, Math.ceil((Date.parse(until) - now) / 60_000));
  const hours = Math.round(minutes / 60);
  if (minutes < 60) return unitFormats.minute().format(minutes);
  return hours < 24 ? unitFormats.hour().format(hours) : unitFormats.day().format(Math.round(hours / 24));
};

export const formatBytes = (size: number) => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${bytesFormat().format(size / 1024)} KB`;
  return `${bytesFormat().format(size / (1024 * 1024))} MB`;
};
