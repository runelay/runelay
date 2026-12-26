/// <reference types="bun" />
import { expect, test } from "bun:test";
import { entryName } from "../authenticator-entry";

test("reads the name the authenticator app will show", () => {
  const uri =
    "otpauth://totp/runelay%20(box.example.com):ana%40example.com?secret=ABCD&issuer=runelay%20(box.example.com)&algorithm=SHA1";
  expect(entryName(uri)).toBe("runelay (box.example.com)");
});
