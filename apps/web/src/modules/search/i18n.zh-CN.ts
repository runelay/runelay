import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { searchMessages as ptBR } from "./i18n.pt-BR";

export const searchMessages: MessagesShape<typeof ptBR> = {
  title: "搜索",
  description: "记忆、技能和工具",
  placeholder: "搜索记忆、技能和工具",
  hint: "在所有连接器中搜索记忆、技能和工具。",
  empty: "未找到与“{term}”相关的内容。",
  sort: "记忆和技能排序",
  rank: "相关性",
  asc: "名称 (A–Z)",
  desc: "名称 (Z–A)",
  moreExcerpts: "显示更多片段",
  moreMemories: "更多记忆",
  moreSkills: "更多技能",
  error: "无法加载搜索结果。",
  retry: "重试",
  collapse: "收起 {name} 的片段",
  expand: "展开 {name} 的片段",
  results: { one: "{count} 条结果", other: "{count} 条结果" },
  passages: { one: "{count} 个片段", other: "{count} 个片段" },
  groups: {
    memories: "记忆",
    skills: "技能",
    tools: "工具",
  },
};
