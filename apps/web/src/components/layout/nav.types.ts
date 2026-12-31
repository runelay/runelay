import type { IconSvgElement } from "@hugeicons/react";
import type { KnowledgeCounts, TeamPermission } from "@runelay/shared";
import type { LinkOptions } from "@tanstack/react-router";
import type { MessageKey } from "@/lib/i18n";

export interface MaskedIcon {
  shape: IconSvgElement;
  cut: IconSvgElement;
  rest: IconSvgElement;
}

export type NavGlyph = IconSvgElement | MaskedIcon;

export type NavTotalKind = keyof KnowledgeCounts;

export interface NavLinkItem {
  label: MessageKey;
  icon: IconSvgElement;
  activeIcon: NavGlyph;
  link: LinkOptions;
  exact?: boolean;
  alsoActiveOn?: string;
  showPendingApprovals?: boolean;
  total?: NavTotalKind;
  permission?: TeamPermission;
}

export interface NavSection {
  label: MessageKey;
  items: NavLinkItem[];
}

export interface NavCategory {
  id: string;
  label: MessageKey;
  icon: IconSvgElement;
  activeIcon: IconSvgElement;
  link: LinkOptions;
  paths: string[];
  showInstalled?: boolean;
  showMemoryFolders?: boolean;
  showSecretVaults?: boolean;
  sections: NavSection[];
}
