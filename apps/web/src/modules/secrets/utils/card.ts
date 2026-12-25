export type CardBrand =
  "visa" | "mastercard" | "amex" | "elo" | "hipercard" | "diners" | "discover" | "jcb" | "unionpay";

const CARD_DIGITS_MAX = 19;
const CARD_LENGTH = 16;

const BRANDS: [CardBrand, RegExp][] = [
  [
    "elo",
    /^(4011(78|79)|431274|438935|451416|457393|457631|457632|504175|506(699|7[0-6]\d|77[0-8])|509\d{3}|627780|636297|636368|650(03[1-3]|03[5-9]|04\d|05[01]|4(0[5-9]|[1-3]\d)|48[5-9]|49\d|5([0-2]\d|3[0-8])|54[1-9]|5[5-8]\d|59[0-8]|7(0\d|1[0-8]|2[0-7])|9(0[1-9]|1\d|20))|6516(5[2-9]|[67]\d)|6550([01]\d|2[1-9]|[34]\d|5[0-8]))/,
  ],
  ["hipercard", /^(606282|384[016])/],
  ["amex", /^3[47]/],
  ["diners", /^3(0[0-5]|[68])/],
  ["jcb", /^35(2[89]|[3-8])/],
  ["visa", /^4/],
  ["mastercard", /^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/],
  ["discover", /^(6011|64[4-9]|65)/],
  ["unionpay", /^62/],
];

const FULL_LENGTH: Partial<Record<CardBrand, number>> = { amex: 15, diners: 14 };

const digitsOf = (value: string) => value.replace(/\D/g, "");

export const cardBrand = (number: string) => {
  const digits = digitsOf(number);
  return BRANDS.find(([, pattern]) => pattern.test(digits))?.[0] ?? null;
};

export const formatCardNumber = (value: string) => {
  const digits = digitsOf(value).slice(0, CARD_DIGITS_MAX);
  const brand = cardBrand(digits);
  const groups = brand === "amex" || brand === "diners" ? /^(\d{1,4})(\d{1,6})?(\d{1,9})?$/ : null;
  const parts = groups ? (groups.exec(digits)?.slice(1).filter(Boolean) ?? []) : (digits.match(/\d{1,4}/g) ?? []);
  return parts.join(" ");
};

export interface PreviewPart {
  at: number;
  text: string;
  typed: boolean;
}

export const previewCardNumber = (value: string): PreviewPart[] => {
  const digits = digitsOf(value).slice(0, CARD_DIGITS_MAX);
  const brand = cardBrand(digits);
  const length = Math.max(digits.length, (brand && FULL_LENGTH[brand]) || CARD_LENGTH);
  const shape = formatCardNumber(digits.padEnd(length, "0"));
  const filled = formatCardNumber(digits).length;
  const parts = [
    { at: 0, text: shape.slice(0, filled), typed: true },
    { at: filled, text: shape.slice(filled).replace(/\d/g, "•"), typed: false },
  ];
  return parts.filter(({ text }) => text);
};

export const formatExpiry = (value: string) => {
  const digits = digitsOf(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

const passesLuhn = (digits: string) =>
  [...digits].reverse().reduce((sum, digit, index) => {
    const value = Number(digit) * (index % 2 ? 2 : 1);
    return sum + (value > 9 ? value - 9 : value);
  }, 0) %
    10 ===
  0;

export const looksMistyped = (number: string, finished: boolean) => {
  const digits = digitsOf(number);
  const brand = cardBrand(digits);
  const complete = digits.length >= ((brand && FULL_LENGTH[brand]) || CARD_LENGTH);
  return digits !== "" && (complete || finished) && (digits.length < 12 || !passesLuhn(digits));
};

export const typedCardValue = (field: string, value: string) => {
  if (field === "number") return formatCardNumber(value);
  if (field === "expiry") return formatExpiry(value);
  return field === "securityCode" ? digitsOf(value).slice(0, 4) : value;
};

export const storedCardValue = (field: string, value: string) =>
  field === "number" ? digitsOf(value) || value : value;

export const shownCardValue = (field: string | undefined, value: string) => {
  const digits = digitsOf(value);
  return field === "number" && digits.length === value.replace(/[\s-]/g, "").length ? formatCardNumber(value) : value;
};
