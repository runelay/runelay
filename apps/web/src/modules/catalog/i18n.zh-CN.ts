import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { catalogMessages as ptBR } from "./i18n.pt-BR";

export const catalogMessages: MessagesShape<typeof ptBR> = {
  title: {
    catalog: "目录",
    installed: "已安装",
  },
  description: "只需连接一次账号，组织内的所有智能体都能使用。",
  search: "搜索目录",
  add: "添加",
  customConnection: "自定义连接",
  importFromClient: "从其他客户端导入",
  emptyQuery: "没有与“{query}”匹配的连接器",
  emptyCatalog: "目录为空",
  emptyDescription: "使用“添加”和“自定义连接”接入任意 MCP 或 OpenAPI 服务器。",
  finishLogin: "完成登录",
  featured: {
    label: "精选",
    connect: "连接",
    conty: "通过智能体运营你的创作者营销活动：简报、邀请、视频审核、优惠券和销售。",
  },
  install: "安装 {name}",
  options: "{name} 选项",
  open: "打开",
  reconnect: "重新连接",
  addAccount: {
    action: "添加另一个账号",
    title: "另一个 {name} 账号",
    description: "使用下方名称创建新连接并打开登录页面。当前连接保持不变。",
    label: "连接名称",
    submit: "添加并登录",
    submitting: "正在添加…",
  },
  remove: "移除",
  removeTitle: "移除 {name}？",
  removeDescription: "它的工具将从组织内所有智能体中消失。此连接的登录信息将被删除。",
  retest: "重新测试已安装的连接器",
  toasts: {
    retested: "已重新测试连接器。",
    installed: "已安装 {name}。",
    tokenRejected: "{name} 不接受该令牌。",
    alreadyConnected: "{name} 已连接。",
    removed: "已移除 {name}。",
  },
};
