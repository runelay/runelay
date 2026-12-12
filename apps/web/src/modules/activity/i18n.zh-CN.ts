import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { activityMessages as ptBR } from "./i18n.pt-BR";

export const activityMessages: MessagesShape<typeof ptBR> = {
  title: "活动",
  description: "你的智能体通过 runelay 发起的每一次调用，实时呈现。",
  live: "实时",
  stats: {
    calls: "调用",
    callsMeta: "7 天",
    errors: "错误率",
    errorsCaption: "{count} 次失败",
    latency: "平均耗时",
    latencyCaption: "每次调用",
    agents: "智能体",
    agentsCaption: "活跃密钥",
  },
  filters: {
    agent: "智能体",
    allAgents: "全部智能体",
    connector: "连接器",
    allConnectors: "全部连接器",
    status: "状态",
    all: "全部",
    ok: "成功",
    error: "错误",
    search: "搜索工具或连接器",
    clear: "清除筛选",
    noAgent: "无密钥",
  },
  list: {
    total: {
      one: "{count} 次调用",
      other: "{count} 次调用",
    },
    emptyTitle: "还没有调用",
    emptyDescription: "智能体通过 runelay 使用工具后，会立即显示在这里。",
    emptyFilteredTitle: "没有符合这些筛选条件的结果",
    emptyFilteredDescription: "试试其他智能体、连接器或状态。",
    failed: "失败",
    cached: "缓存",
  },
};
