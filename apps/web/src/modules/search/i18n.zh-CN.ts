import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { searchMessages as ptBR } from "./i18n.pt-BR";

export const searchMessages: MessagesShape<typeof ptBR> = {
  title: "搜索",
  description: "记忆、技能和工具",
  placeholder: "搜索记忆、技能和工具",
  hint: "在所有连接器中搜索记忆、技能和工具。",
  empty: "未找到与“{term}”相关的内容。",
  groups: {
    memories: "记忆",
    skills: "技能",
    tools: "工具",
  },
};
