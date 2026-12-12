import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { onboardingMessages as ptBR } from "./i18n.pt-BR";

export const onboardingMessages: MessagesShape<typeof ptBR> = {
  title: "快速上手",
  nextStep: "下一步：{step}。",
  continue: "继续",
  dismiss: "关闭",
};
