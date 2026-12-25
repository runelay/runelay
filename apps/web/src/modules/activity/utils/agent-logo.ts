import { AGENT_LOGO_MATCHERS } from "@/modules/activity/constants/agent-logos.constants";

export const agentLogo = (name: string) => AGENT_LOGO_MATCHERS.find(({ pattern }) => pattern.test(name))?.logo ?? null;
