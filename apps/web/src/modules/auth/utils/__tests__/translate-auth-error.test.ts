/// <reference types="bun" />
import { afterAll, expect, test } from "bun:test";

const globals = { navigator: { language: "pt-BR" }, document: { documentElement: { lang: "" } } };
const originals = Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("pt-BR");
const { translateAuthError } = await import("../translate-auth-error");

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("wrong credentials and a taken email are told in the language of the panel", () => {
  expect(translateAuthError("Invalid email or password", "INVALID_EMAIL_OR_PASSWORD")).toBe(
    "E-mail ou senha incorretos.",
  );
  expect(translateAuthError("User already exists.", "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL")).toBe(
    "Já existe uma conta com este e-mail. Entre com ela ou use outro.",
  );
});

test("the first account without the access code says so whatever the server text is", () => {
  expect(translateAuthError("anything", "SETUP_TOKEN_REQUIRED")).toBe(
    "Para criar a primeira conta, cole o código de acesso do servidor que apareceu no fim da instalação.",
  );
});

test("an unknown code keeps what the server said, and silence has its own message", () => {
  expect(translateAuthError("Provider not found", "PROVIDER_NOT_FOUND")).toBe("Provider not found");
  expect(translateAuthError(undefined)).toBe("O servidor não respondeu. Tente de novo em instantes.");
});
