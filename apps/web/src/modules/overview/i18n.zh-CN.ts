import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { overviewMessages as ptBR } from "./i18n.pt-BR";

export const overviewMessages: MessagesShape<typeof ptBR> = {
  header: {
    question: "欢迎来到你的记忆库",
    searchSource: "搜索连接",
    noSources: "未找到连接。",
    loadingSources: "正在搜索连接…",
    viewMemories: "在记忆中查看",
    ask: "向你的记忆提问",
    range: "{organization} 最近 {days} 天。",
  },
  kinds: {
    connectors: "连接器",
    skills: "技能",
    memories: "记忆",
    search: "搜索",
    context: "上下文",
  },
  calls: {
    one: "{count} 次调用",
    other: "{count} 次调用",
  },
  errors: {
    one: "{count} 个错误",
    other: "{count} 个错误",
  },
  callsWidget: {
    title: "调用",
    days: "{days} 天",
    noPrevious: "没有可对比的上一周期。",
    vsPrevious: "与上一周期相比。",
    sparkline: "每日调用量",
  },
  delta: {
    tooltip: "与前 30 天相比",
  },
  errorRate: {
    title: "错误率",
    average: "平均 {duration}",
    failed: {
      one: "{count} 次调用失败",
      other: "{count} 次调用失败",
    },
    strip: "每日错误数",
  },
  connections: {
    title: "连接",
    viewAll: "查看全部",
    tools: "{count} 个工具",
    attention: "{count} 个需要处理",
  },
  daily: {
    title: "每日活动",
    figure: "每日调用量",
    barLabel: "{day}：连接器调用 {connectors} 次，上下文 {context} 次，错误 {errors} 个",
  },
  usageByKind: {
    title: "按类型统计用量",
    gauge: "按类型统计调用",
    callsShare: "{calls} 次调用 · {share}",
    callsUnit: "次调用",
  },
  topConnectors: {
    title: "常用连接器",
    empty: "此期间没有调用任何连接器。",
  },
  topTools: {
    title: "最常用的工具",
    empty: "此期间没有调用任何工具。",
  },
  recentSkills: {
    title: "最近的技能",
    reads: {
      one: "读取 {count} 次",
      other: "读取 {count} 次",
    },
    empty: "此期间没有读取任何技能。",
  },
  recentMemories: {
    title: "最近的记忆",
    accesses: {
      one: "访问 {count} 次",
      other: "访问 {count} 次",
    },
    empty: "此期间没有使用任何记忆。",
  },
  empty: {
    title: "还没有调用",
    description: "创建 API 密钥并连接你的第一个智能体。调用记录会显示在这里。",
    action: "创建 API 密钥",
    live: {
      one: "你的密钥 {keys} 已被使用。向智能体提个问题，调用记录就会显示在这里。",
      other: "你的密钥 {keys} 已被使用。向智能体提个问题，调用记录就会显示在这里。",
    },
  },
};
