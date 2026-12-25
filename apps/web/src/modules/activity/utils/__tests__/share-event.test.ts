/// <reference types="bun" />
import { expect, test } from "bun:test";
import { shareEvent } from "../share-event";

test("names what happened to a share link", () => {
  expect(shareEvent("runelay", "share_secret:api")).toEqual({ key: "shares.activity.created", name: "api" });
  expect(shareEvent("runelay", "open_share:api:prod")).toEqual({ key: "shares.activity.opened", name: "api:prod" });
  expect(shareEvent("runelay", "cancel_share:api")).toEqual({ key: "shares.activity.cancelled", name: "api" });
});

test("leaves every other call as it is", () => {
  expect(shareEvent("runelay", "read_secret")).toBeNull();
  expect(shareEvent("github", "share_secret:api")).toBeNull();
});
