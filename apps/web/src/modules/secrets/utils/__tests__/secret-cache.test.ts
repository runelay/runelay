/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { SecretVaultsView, SecretView } from "@runelay/shared";
import { applySecretChange, countSecret, mapSecretPages } from "../secret-cache";

const secret = (id: string): SecretView => ({
  id,
  name: id,
  type: "key",
  fieldNames: null,
  site: null,
  vaultId: null,
  vaultName: null,
  level: "edit",
  apiKeyIds: [],
  approval: "hour",
  receivedFrom: null,
  ownerId: "me",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const vaults: SecretVaultsView = {
  personalCount: 2,
  vaults: [{ id: "v1", name: "Ops", color: "red", level: "edit", canManage: false, itemCount: 1, access: null }],
};

describe("secret cache", () => {
  test("removing an item lowers the total of every page", () => {
    const pages = {
      pageParams: [0, 1],
      pages: [
        { items: [secret("a")], total: 2, nextCursor: 1 },
        { items: [secret("b")], total: 2, nextCursor: null },
      ],
    };
    const next = mapSecretPages(pages, (item) => (item.id === "b" ? null : item));
    expect(next.pages.map(({ items, total }) => [items.length, total])).toEqual([
      [1, 1],
      [0, 1],
    ]);
  });

  test("moving fills the vault and changes both counts", () => {
    expect(applySecretChange(secret("a"), { vaultId: "v1" }, vaults)).toMatchObject({
      vaultId: "v1",
      vaultName: "Ops",
    });
    const next = countSecret(countSecret(vaults, null, -1), "v1", 1);
    expect([next.personalCount, next.vaults[0]?.itemCount]).toEqual([1, 2]);
  });

  test("never puts a typed value in the cache", () => {
    expect(JSON.stringify(applySecretChange(secret("a"), { value: "typed-value" }, vaults))).not.toContain(
      "typed-value",
    );
  });
});
