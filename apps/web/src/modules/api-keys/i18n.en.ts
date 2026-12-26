import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { apiKeysMessages as ptBR } from "./i18n.pt-BR";

export const apiKeysMessages: MessagesShape<typeof ptBR> = {
  title: "API keys",
  description: "Each agent signs in to runelay with its own key.",
  viewer: "Viewers can use and revoke their existing API keys. Ask an admin to change your role if you need a new key.",
  newKey: "New key",
  empty: "No keys yet. Create one for each agent that will use runelay.",
  unnamed: "Unnamed",
  meta: "created {created} · last used {lastUsed}",
  activity: "Activity",
  revoke: "Revoke",
  revokeTitle: "Revoke {name}?",
  revokeDescription: "The agent using this key loses access to every connection right away.",
  revoked: "{name} revoked.",
  create: {
    title: "New API key",
    description: "One key per agent makes it easy to revoke just one of them.",
    createdTitle: "Key created",
    createdDescription: "Copy it now: it won't be shown again.",
    copy: "Copy key",
    name: "Name",
    nameHint: "So you know where each call comes from.",
    namePlaceholder: "claude-code on mac",
    submit: "Create key",
    created: "Key created.",
  },
  snippets: {
    install: "Install",
    copy: "Copy {client} config",
    allClients: "All at once",
    allClientsFile: "on your computer",
  },
};
