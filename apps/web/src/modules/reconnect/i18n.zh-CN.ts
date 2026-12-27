import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { reconnectMessages as ptBR } from "./i18n.pt-BR";

export const reconnectMessages: MessagesShape<typeof ptBR> = {
  banner: {
    dismissAll: "全部忽略",
    pending: {
      one: "1 个账号需要登录",
      other: "{count} 个账号需要登录",
    },
    hint: "一次性全部完成。",
  },
  row: {
    connected: "已连接",
    waiting: "正在等待另一个标签页中的登录",
    next: "下一个",
    skipped: "已跳过",
    queued: "排队中",
  },
  queue: {
    remaining: {
      one: "还剩 1 个登录",
      other: "还剩 {count} 个登录",
    },
    title: "登录",
    description: "每个账号会在新标签页中打开登录页面。返回时，它已显示为已连接。",
    connect: "连接 {name}",
    connectAll: "全部连接",
    skip: "跳过",
  },
  progress: "{done} / {total}",
  done: {
    none: "没有待处理的登录",
    almost: "几乎全部已连接",
    all: "全部已连接",
    skipped: {
      one: "有 1 个账号留待稍后处理。你随时可以在“连接器”中找到它。",
      other: "有 {count} 个账号留待稍后处理。你随时可以在“连接器”中找到它们。",
    },
    ready: "你的智能体已经可以通过 runelay 使用这些账号。",
    viewConnectors: "查看连接器",
  },
};
