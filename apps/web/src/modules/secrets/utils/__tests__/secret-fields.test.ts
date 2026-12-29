/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { createSecretSchema, type SecretView, updateSecretSchema } from "@runelay/shared";
import { fieldDraft, fieldIssue, fieldLabelKey, fieldPayload, initialFields, issueField } from "../secret-fields";
import { finalSecretName, typedSecretName } from "../secret-name";

describe("secret fields", () => {
  test("a stored field without a new value is sent by name only", () => {
    const fields = [fieldDraft("HOST", "", true), fieldDraft("TOKEN", "new", true), fieldDraft("EXTRA", "")];
    expect(fieldPayload(fields, "login")).toEqual([{ name: "HOST" }, { name: "TOKEN", value: "new" }]);
    expect(updateSecretSchema.safeParse({ fields: fieldPayload(fields, "login") }).success).toBe(true);
  });

  test("labels only the known fields of logins and databases, and sends the raw names", () => {
    expect(fieldLabelKey("login", "username")).toBe("secrets.fieldLabels.username");
    expect(fieldLabelKey("database", "host")).toBe("secrets.fieldLabels.host");
    expect(fieldLabelKey("login", "host")).toBeUndefined();
    expect(fieldLabelKey("env", "password")).toBeUndefined();
    expect(fieldLabelKey("login", "constructor")).toBeUndefined();
    const fields = initialFields("login").map((field) => ({ ...field, value: "x" }));
    expect(fieldPayload(fields, "login").map(({ name }) => name)).toEqual(["username", "password", "url"]);
  });

  test("editing offers the preset fields that were never saved and keeps the extra ones", () => {
    const secret = { fieldNames: ["pin", "username"] } as SecretView;
    expect(initialFields("login", secret).map(({ name, stored, preset }) => [name, stored, preset])).toEqual([
      ["username", true, true],
      ["password", false, true],
      ["url", false, true],
      ["pin", true, undefined],
    ]);
    expect(fieldPayload(initialFields("login", secret), "login")).toEqual([{ name: "username" }, { name: "pin" }]);
    expect(initialFields("env")).toHaveLength(1);
  });

  test("points to the field that has the problem", () => {
    const fields = [fieldDraft("A", "x"), fieldDraft("", "y"), fieldDraft("A", "z"), fieldDraft("1B", "w")];
    const keys = fields.map(({ key }) => key);
    expect(issueField(fields, "name")).toBe(keys[1]);
    expect(issueField(fields, "duplicate")).toBe(keys[2]);
    expect(issueField(fields, "none")).toBe(keys[0]);
    expect(issueField(fields, "total")).toBeUndefined();
  });

  test("names what is wrong before the request", () => {
    expect(fieldIssue([fieldDraft("A", "")])).toBe("none");
    expect(fieldIssue([fieldDraft("", "x")])).toBe("name");
    expect(fieldIssue([fieldDraft("1A", "x")])).toBe("invalid");
    expect(fieldIssue([fieldDraft("A", "x"), fieldDraft("A", "y")])).toBe("duplicate");
    expect(fieldIssue([fieldDraft("A", "x".repeat(10_001))])).toBe("tooLong");
    expect(fieldIssue(Array.from({ length: 101 }, (_, index) => fieldDraft(`A${index}`, "x")))).toBe("tooMany");
    expect(fieldIssue(Array.from({ length: 6 }, (_, index) => fieldDraft(`A${index}`, "x".repeat(9_000))))).toBe(
      "total",
    );
    expect(fieldIssue([fieldDraft("A", "x")])).toBeNull();
  });
});

describe("secret name", () => {
  test("turns what the person types into a valid name", () => {
    expect(typedSecretName("Produção API ")).toBe("producao-api-");
    const name = finalSecretName("  Produção -- API_ ");
    expect(name).toBe("producao-api");
    expect(createSecretSchema.safeParse({ name, value: "x", apiKeyIds: [] }).success).toBe(true);
  });
});
