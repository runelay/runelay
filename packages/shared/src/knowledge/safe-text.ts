const SECRET_MARKS = [
  "-----begin private key",
  "-----begin openssh private key",
  "-----begin rsa private key",
  "authorization:",
  "authorization=",
  "bearer ",
  "github_pat_",
  "ghp_",
  "xoxb-",
  "xoxp-",
  "sk-live-",
  "sk_live_",
  "sk-proj-",
  "rk_live_",
  "x-api-key:",
  "x-runelay-unlock-token",
  "#key=",
  "?access_token=",
  "?token=",
  "&token=",
];

const ASSIGNED_SECRET =
  /(?:apikey|accesstoken|refreshtoken|secret|token|password|passphrase|senha|segredo|cookie|sessionid)[=:]/;
const CONTROL = /[^\P{Cc}\n\r\t]/u;
const EDGES = /^[^a-z0-9]+|[^a-z0-9]+$/g;
const HIDDEN = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]/u;

const looksLikeToken = (word: string) => {
  const token = word.replace(EDGES, "");
  if (token.startsWith("sk-") && token.length >= 18) return true;
  if (token.startsWith("eyj") && token.split(".").length === 3 && token.length > 28) return true;
  return token.includes("://") && (token.includes("@") || (token.includes("/s/") && token.includes("#")));
};

export const holdsSecret = (value: string) => {
  const text = value.toLowerCase();
  if (CONTROL.test(text) || SECRET_MARKS.some((mark) => text.includes(mark))) return true;
  if (ASSIGNED_SECRET.test(text.replace(/[\s'"`_-]/g, ""))) return true;
  return text.split(/\s+/).some(looksLikeToken);
};

const holdsEmail = (value: string) =>
  value.split(/\s+/).some((word) => /^[^@]+@.*\./.test(word.toLowerCase().replace(EDGES, "")));

export const isSafeText = (value: string) => !holdsSecret(value) && !holdsEmail(value);

export const hidesText = (value: string) => HIDDEN.test(value);
