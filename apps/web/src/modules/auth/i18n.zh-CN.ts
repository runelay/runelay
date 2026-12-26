import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { authMessages as ptBR } from "./i18n.pt-BR";

export const authMessages: MessagesShape<typeof ptBR> = {
  signin: {
    title: "登录",
    description: "你的连接集中在这里，所有智能体共用一套。",
    submit: "登录",
    switchPrompt: "第一次使用？",
    switch: "创建账号",
  },
  signup: {
    title: "创建账号",
    description: "第一个账号将成为此 runelay 的所有者。",
    submit: "创建账号",
    switchPrompt: "已有账号？",
    switch: "登录",
  },
  setup: {
    title: "设置你的 runelay",
    description: "创建所有者账号。它将管理此服务器的连接、记忆和密钥。",
    submit: "创建所有者账号",
    switchPrompt: "",
    switch: "",
  },
  fallbackError: "服务器没有响应，请稍后重试。",
  wait: {
    network: "此网络的尝试次数过多，请在 {time} 后重试。",
    networkShort: "此网络的尝试次数过多，请稍后再试。",
    account: "此账号的尝试次数过多，请在 {time} 后重试。",
    accountShort: "此账号的尝试次数过多，请稍后再试。",
  },
  fields: {
    name: "姓名",
    email: "邮箱",
    setupToken: "服务器访问码",
    setupTokenHint: "安装 runelay 的人会在安装结束时获得此代码。你也可以直接粘贴完整链接。",
    password: "密码",
    passwordHint: "至少 8 个字符。",
  },
  serverErrors: {
    wrongCredentials: "邮箱或密码不正确。",
    emailTaken: "此邮箱已有账号。请直接登录或使用其他邮箱。",
    invalidEmail: "请检查输入的邮箱。",
    passwordTooLong: "密码过长。",
    signupClosed: "注册已关闭。请向此 runelay 的管理员申请访问权限。",
    setupTokenRequired: "要创建第一个账号，请粘贴安装结束时显示的服务器访问码。",
  },
};
