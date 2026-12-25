import {
  SECRET_FIELDS_MAX,
  SECRET_FIELDS_TOTAL_MAX,
  SECRET_VALUE_MAX,
  type SecretType,
  type SecretView,
} from "@runelay/shared";
import { SECRET_FIELD_LABELS, SECRET_PRESET_FIELDS } from "@/modules/secrets/constants/secret.constants";
import { storedCardValue } from "./card";

export const SECRET_FIELD_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_.-]{0,63}$/;

export interface FieldDraft {
  key: string;
  name: string;
  value: string;
  stored: boolean;
  preset?: boolean;
}

export type FieldIssue = "none" | "name" | "invalid" | "duplicate" | "tooLong" | "tooMany" | "total";

export const fieldDraft = (name = "", value = "", stored = false): FieldDraft => ({
  key: crypto.randomUUID(),
  name,
  value,
  stored,
});

export const fieldLabelKey = (type: SecretType, name: string) => {
  const labels = SECRET_FIELD_LABELS[type];
  return labels && Object.hasOwn(labels, name) ? labels[name] : undefined;
};

export const initialFields = (type: SecretType, secret?: SecretView): FieldDraft[] => {
  const stored = secret?.fieldNames ?? [];
  const labelled = (SECRET_PRESET_FIELDS[type] ?? []).filter((name) => fieldLabelKey(type, name));
  const preset = labelled.map((name) => ({ ...fieldDraft(name, "", stored.includes(name)), preset: true }));
  const extra = stored.filter((name) => !labelled.includes(name)).map((name) => fieldDraft(name, "", true));
  const all = [...preset, ...extra];
  return all.length > 0 ? all : [fieldDraft()];
};

export const savedFields = (fields: FieldDraft[]) => fields.filter(({ stored, value }) => stored || value !== "");

const storedValue = (type: SecretType, name: string, value: string) =>
  type === "card" ? storedCardValue(name, value) : value;

export const fieldPayload = (fields: FieldDraft[], type: SecretType) =>
  savedFields(fields).map(({ name, value }) =>
    value === "" ? { name } : { name, value: storedValue(type, name, value) },
  );

export const fieldIssue = (fields: FieldDraft[]): FieldIssue | null => {
  const saved = savedFields(fields);
  if (saved.length === 0) return "none";
  if (saved.length > SECRET_FIELDS_MAX) return "tooMany";
  if (saved.some(({ name }) => name === "")) return "name";
  if (saved.some(({ name }) => !SECRET_FIELD_NAME_PATTERN.test(name))) return "invalid";
  if (new Set(saved.map(({ name }) => name)).size < saved.length) return "duplicate";
  if (saved.some(({ value }) => value.length > SECRET_VALUE_MAX)) return "tooLong";
  return saved.reduce((total, { value }) => total + value.length, 0) > SECRET_FIELDS_TOTAL_MAX ? "total" : null;
};

export const issueField = (fields: FieldDraft[], issue: FieldIssue) => {
  const saved = savedFields(fields);
  const found: Partial<Record<FieldIssue, FieldDraft | undefined>> = {
    none: fields[0],
    name: saved.find(({ name }) => name === ""),
    invalid: saved.find(({ name }) => !SECRET_FIELD_NAME_PATTERN.test(name)),
    duplicate: saved.find(({ name }, index) => saved.findIndex((field) => field.name === name) < index),
    tooLong: saved.find(({ value }) => value.length > SECRET_VALUE_MAX),
  };
  return found[issue]?.key;
};
