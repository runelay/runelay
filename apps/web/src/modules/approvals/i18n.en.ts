import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { approvalsMessages as ptBR } from "./i18n.pt-BR";

export const approvalsMessages: MessagesShape<typeof ptBR> = {
  description: "Agent calls waiting for your decision.",
  tabs: {
    label: "Filter requests",
    pending: "Pending",
    history: "History",
  },
  empty: {
    pendingTitle: "Nothing waiting",
    pendingDescription: "When a policy asks for approval, the call shows up here.",
    historyTitle: "No decided requests",
    historyDescription: "Approved, denied, used and expired requests show up here.",
  },
  status: {
    pending: "Pending",
    approved: "Approved",
    denied: "Denied",
    used: "Used",
    expired: "Expired",
  },
  unknownPerson: "Removed person",
  viaKey: "via API key",
  viaNamedKey: "via key {key}",
  noKey: "no key",
  requestedAgo: "{person} · {age}",
  detail: {
    back: "All requests",
    address: "Address",
    arguments: "Arguments",
    policy: "Policy",
    deletedPolicy: "Deleted policy",
    requestedBy: "Requested by",
    apiKey: "API key",
    requestedAt: "Requested at",
    expiresAt: "Expires at",
    decidedBy: "Decided by",
    decidedThroughKey: "{person} · via API key {key}",
    decidedAt: "Decided at",
    reason: "Reason",
  },
};
