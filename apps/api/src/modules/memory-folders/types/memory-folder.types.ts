import type { MemoryFolderView } from "@runelay/shared";

export interface MemoryFolderRow extends Omit<MemoryFolderView, "memoryCount" | "skillCount" | "roleIds"> {
  restricted: 0 | 1;
}

export interface FolderMatchRow extends MemoryFolderRow {
  parentName: string | null;
  matched: "id" | "name" | "path";
}

export interface AgentFolderRow {
  id: string;
  name: string;
  parentId: string | null;
  agent: 0 | 1;
}

export interface AgentFolders {
  rootId: string | null;
  own: AgentFolderRow | null;
  others: string[];
}

export interface MemoryFolderViewRow extends Omit<MemoryFolderView, "roleIds"> {
  roleIds: string | null;
}
