import type { CardBrand } from "@/modules/secrets/utils/card";

interface CardBrandStyle {
  name: string;
  fill: string;
  mark: string;
  size?: number;
}

export const CARD_BRAND: Record<CardBrand, CardBrandStyle> = {
  visa: { name: "Visa", fill: "#1434CB", mark: "VISA", size: 10 },
  mastercard: { name: "Mastercard", fill: "#2B2B30", mark: "" },
  amex: { name: "American Express", fill: "#006FCF", mark: "AMEX", size: 8.5 },
  elo: { name: "Elo", fill: "#0B0B0C", mark: "elo", size: 11 },
  hipercard: { name: "Hipercard", fill: "#B3131B", mark: "Hiper", size: 8.5 },
  diners: { name: "Diners Club", fill: "#0079BE", mark: "Diners", size: 7.5 },
  discover: { name: "Discover", fill: "#E55C20", mark: "Discover", size: 6.2 },
  jcb: { name: "JCB", fill: "#0B7A3B", mark: "JCB" },
  unionpay: { name: "UnionPay", fill: "#00677D", mark: "Union", size: 8 },
};
