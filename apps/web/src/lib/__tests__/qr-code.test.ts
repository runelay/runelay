/// <reference types="bun" />
import { expect, test } from "bun:test";
import { qrCode } from "../qr-code";

const FINDER = ["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"];

const corner = (modules: boolean[][], top: number, left: number) =>
  modules.slice(top, top + 7).map((row) =>
    row
      .slice(left, left + 7)
      .map(Number)
      .join(""),
  );

const fingerprint = (text: string) =>
  Bun.hash(
    qrCode(text)
      .map((row) => row.map(Number).join(""))
      .join("\n"),
  ).toString(16);

test("draws a square code with the three finder marks", () => {
  const modules = qrCode("otpauth://totp/runelay:ana%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=runelay");
  const end = modules.length - 7;
  expect((modules.length - 17) % 4).toBe(0);
  expect(modules.every((row) => row.length === modules.length)).toBe(true);
  expect(corner(modules, 0, 0)).toEqual(FINDER);
  expect(corner(modules, 0, end)).toEqual(FINDER);
  expect(corner(modules, end, 0)).toEqual(FINDER);
});

test("keeps drawing the codes a phone camera already read", () => {
  expect(fingerprint("runelay")).toBe("b9ac381ccb1aaae9");
  expect(fingerprint("x".repeat(200))).toBe("7ca429773a636082");
});
