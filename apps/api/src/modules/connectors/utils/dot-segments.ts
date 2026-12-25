const SEPARATOR = /[/\\]|%2f|%5c/i;

const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

const isBlank = (value: string) => {
  try {
    return decodeURIComponent(value.replace(/%(?:25)+/g, "%")).trim() === "";
  } catch {
    return false;
  }
};

export const hasBlankSegment = (url: string) =>
  url
    .replace(/^[a-z]+:\/\//i, "")
    .split("/")
    .some((segment) => isBlank(segment.split(":")[0] ?? ""));

export const isBlankValue = (value: unknown) => isBlank(String(value ?? ""));

export const hasDotSegment = (path: string) =>
  path
    .replace(/%(?:25)+/g, "%")
    .split(SEPARATOR)
    .some((segment) => DOT_SEGMENT.test(segment));
