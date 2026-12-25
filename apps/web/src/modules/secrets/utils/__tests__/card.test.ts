/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  cardBrand,
  formatCardNumber,
  formatExpiry,
  looksMistyped,
  previewCardNumber,
  shownCardValue,
  storedCardValue,
} from "../card";

describe("card", () => {
  test.each([
    ["4111 1111 1111 1111", "visa"],
    ["5555555555554444", "mastercard"],
    ["2223003122003222", "mastercard"],
    ["378282246310005", "amex"],
    ["6362970000457013", "elo"],
    ["6062826786276634", "hipercard"],
    ["30569309025904", "diners"],
    ["6011111111111117", "discover"],
    ["3530111333300000", "jcb"],
    ["6200000000000005", "unionpay"],
    ["9999", null],
  ] as const)("reads the brand of %s", (number, brand) => {
    expect(cardBrand(number)).toBe(brand);
    if (brand) expect(looksMistyped(number, true)).toBe(false);
  });

  test("groups the number and the expiry while typing", () => {
    expect(formatCardNumber("41111")).toBe("4111 1");
    expect(formatCardNumber("378282246310005")).toBe("3782 822463 10005");
    expect(formatExpiry("12")).toBe("12");
    expect(formatExpiry("1229")).toBe("12/29");
    expect(formatExpiry("12/2")).toBe("12/2");
  });

  test("warns about a wrong number only when it is complete or left", () => {
    expect(looksMistyped("4111 1111 1111 1112", false)).toBe(true);
    expect(looksMistyped("4111 1111", false)).toBe(false);
    expect(looksMistyped("4111 1111", true)).toBe(true);
    expect(looksMistyped("", true)).toBe(false);
  });

  test("stores digits and shows groups", () => {
    expect(storedCardValue("number", "4111 1111 1111 1111")).toBe("4111111111111111");
    expect(storedCardValue("cardholder", "ANA 2")).toBe("ANA 2");
    expect(shownCardValue("number", "4111111111111111")).toBe("4111 1111 1111 1111");
    expect(shownCardValue("number", "virtual-4111")).toBe("virtual-4111");
  });
});

test("the preview fills the number over the dots", () => {
  const shown = (value: string) => previewCardNumber(value).map(({ text }) => text);
  expect(shown("")).toEqual(["•••• •••• •••• ••••"]);
  expect(shown("41111")).toEqual(["4111 1", "••• •••• ••••"]);
  expect(shown("3782 82")).toEqual(["3782 82", "•••• •••••"]);
  expect(shown("4111 1111 1111 1111")).toEqual(["4111 1111 1111 1111"]);
});
