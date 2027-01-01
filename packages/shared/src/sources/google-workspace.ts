import type { WorkspaceService } from "./source.types";

const service = (
  label: string,
  host: string,
  product: string | null,
  ...scopes: string[]
): WorkspaceService & { label: string } => ({
  label,
  host: host + ".googleapis.com",
  ...(product ? { productApi: product + ".googleapis.com" } : {}),
  scopes: scopes.map((scope) => "https://www.googleapis.com/auth/" + scope),
});
const services = [
  service("Gmail", "gmailmcp", "gmail", "gmail.readonly", "gmail.compose", "gmail.modify"),
  service("Drive", "drivemcp", "drive", "drive.readonly", "drive.file"),
  service("Docs", "docsmcp", "docs", "drive.readonly", "drive.file", "documents.readonly", "documents"),
  service("Sheets", "sheetsmcp", "sheets", "drive.readonly", "drive.file", "spreadsheets.readonly", "spreadsheets"),
  service("Slides", "slidesmcp", "slides", "drive.readonly", "drive.file", "presentations.readonly", "presentations"),
  service(
    "Calendar",
    "calendarmcp",
    "calendar-json",
    "calendar.calendarlist.readonly",
    "calendar.events.freebusy",
    "calendar.events.readonly",
    "calendar.events",
  ),
  service(
    "Chat",
    "chatmcp",
    "chat",
    "chat.spaces.readonly",
    "chat.spaces.create",
    "chat.memberships",
    "chat.memberships.readonly",
    "chat.messages.readonly",
    "chat.messages.create",
    "chat.messages.reactions.create",
    "chat.users.readstate",
    "chat.users.spacesettings",
  ),
  service("Tasks", "tasksmcp", null, "tasks.readonly", "tasks"),
  service("People", "people", null, "directory.readonly", "userinfo.profile", "contacts.readonly"),
];
export const workspaceServers = services.map(({ label, host }) => ({ label, value: "https://" + host + "/mcp/v1" }));
const endpoints = new Map(services.map(({ label: _, ...item }) => [item.host, item]));
export const workspaceAt = (address: string) => {
  const url = URL.canParse(address) ? new URL(address) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port || /[?#\\]/.test(address)) return;
  const endpoint = endpoints.get(url.hostname);
  if (!endpoint) return;
  if (
    !/^\/mcp\/v1(self)?\/?$/.test(url.pathname) ||
    (address.toLowerCase() !== url.origin + url.pathname &&
      address.toLowerCase() !== url.origin + ":443" + url.pathname)
  )
    return;
  if (url.hostname === "people.googleapis.com" && url.pathname.includes("self")) return;
  return endpoint;
};
