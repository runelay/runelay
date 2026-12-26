import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { searchMessages as ptBR } from "./i18n.pt-BR";

export const searchMessages: MessagesShape<typeof ptBR> = {
  title: "Search",
  description: "Memories, skills and tools",
  placeholder: "Search memories, skills and tools",
  hint: "Search memories, skills and tools across every connector.",
  empty: "Nothing found for “{term}”.",
  sort: "Sort memories and skills",
  rank: "Relevance",
  asc: "Name (A–Z)",
  desc: "Name (Z–A)",
  moreExcerpts: "Show more passages",
  moreMemories: "More memories",
  moreSkills: "More skills",
  error: "Could not load results.",
  retry: "Retry",
  collapse: "Collapse passages in {name}",
  expand: "Expand passages in {name}",
  results: { one: "{count} result", other: "{count} results" },
  passages: { one: "{count} passage", other: "{count} passages" },
  groups: {
    memories: "Memories",
    skills: "Skills",
    tools: "Tools",
  },
};
