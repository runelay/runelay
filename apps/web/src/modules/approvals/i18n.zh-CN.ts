import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { approvalsMessages as ptBR } from "./i18n.pt-BR";

export const approvalsMessages: MessagesShape<typeof ptBR> = {
  description: "等待你决定的智能体调用。",
  tabs: {
    label: "筛选请求",
    pending: "待处理",
    history: "历史记录",
  },
  empty: {
    pendingTitle: "暂无待处理项",
    pendingDescription: "当策略要求审批时，相应调用会显示在这里。",
    historyTitle: "暂无已处理的请求",
    historyDescription: "已批准、已拒绝、已使用和已过期的请求会显示在这里。",
  },
  status: {
    pending: "待处理",
    approved: "已批准",
    denied: "已拒绝",
    used: "已使用",
    expired: "已过期",
  },
  unknownPerson: "已移除的成员",
  viaKey: "通过 API 密钥",
  viaNamedKey: "通过密钥 {key}",
  noKey: "无密钥",
  requestedAgo: "{person} · {age}",
  detail: {
    back: "全部请求",
    address: "地址",
    arguments: "参数",
    policy: "策略",
    deletedPolicy: "已删除的策略",
    requestedBy: "请求人",
    apiKey: "API 密钥",
    requestedAt: "请求时间",
    expiresAt: "过期时间",
    decidedBy: "处理人",
    decidedThroughKey: "{person} · 通过 API 密钥 {key}",
    decidedAt: "处理时间",
    reason: "原因",
  },
};
