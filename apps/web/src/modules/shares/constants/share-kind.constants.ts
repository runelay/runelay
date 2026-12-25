import type { IconSvgElement } from "@hugeicons/react";
import type { MemoryFolderColor, ShareKind, TeamPermission } from "@runelay/shared";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { RailBookIcon } from "@/components/layout/rail-icons";

type ContentKind = Exclude<ShareKind, "secret">;

export const SHARE_COLLECTION = { secret: "secrets", memory: "memories", skill: "skills" } as const satisfies Record<
  ShareKind,
  string
>;

export const SHARE_KIND_ICON: Record<ContentKind, IconSvgElement> = { memory: RailBookIcon, skill: PanelSkillsIcon };

export const SHARE_KIND_COLOR: Record<ContentKind, MemoryFolderColor> = { memory: "pink", skill: "purple" };

export const SAVE_PERMISSION: Partial<Record<ShareKind, TeamPermission>> = {
  memory: "memories.write",
  skill: "skills.write",
};

export const SHARE_KIND_HOME = { secret: "/secrets", memory: "/memory", skill: "/skills" } as const;
