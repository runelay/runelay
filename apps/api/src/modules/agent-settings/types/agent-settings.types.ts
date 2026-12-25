import type { AuthMethod } from "@/modules/auth/types/auth.types";

export type AgentItemsTable = "memories" | "skills";

export interface ItemAuthor {
  organizationId: string;
  viewerId: string | null;
  authMethod: AuthMethod;
}
