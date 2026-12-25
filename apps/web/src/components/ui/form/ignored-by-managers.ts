export const IGNORED_BY_MANAGERS = {
  "data-1p-ignore": "true",
  "data-lpignore": "true",
  "data-bwignore": "true",
  "data-form-type": "other",
} as const;

const LOGIN_TYPES = new Set(["password", "email"]);

export const managerAttributes = (type = "text", autoComplete = "off") =>
  autoComplete === "off" && !LOGIN_TYPES.has(type) ? IGNORED_BY_MANAGERS : undefined;
