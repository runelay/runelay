/// <reference types="bun" />
import { expect, test } from "bun:test";
import { entryName, keyLines } from "../authenticator-entry";

test("splits the key into two lines of four groups without changing it", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const lines = keyLines(secret);
  expect(lines).toEqual(["GEZD GNBV GY3T QOJQ", "GEZD GNBV GY3T QOJQ"]);
  expect(lines.join("").replaceAll(" ", "")).toBe(secret);
});

test("reads the name the authenticator app will show", () => {
  const uri =
    "otpauth://totp/runelay%20(box.example.com):ana%40example.com?secret=ABCD&issuer=runelay%20(box.example.com)&algorithm=SHA1";
  expect(entryName(uri)).toBe("runelay (box.example.com)");
});
