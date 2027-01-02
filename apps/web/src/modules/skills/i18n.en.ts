import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { skillsMessages as ptBR } from "./i18n.pt-BR";

export const skillsMessages: MessagesShape<typeof ptBR> = {
  page: {
    title: "Skills",
    search: "Search skills",
    loadFailed: "Could not load skills.",
    total: { one: "{count} skill", other: "{count} skills" },
  },
  add: {
    action: "Add skill",
    description: "Use a public link, upload a file or write it here.",
    method: "Import method",
    fileTab: "File",
    linkTab: "Link",
    writeTab: "Write",
    fallbackSlug: "skill",
    descriptionHint: "Agents use this text to decide when to load the skill.",
    bodyPlaceholder: "What the agent should do, in Markdown",
    source: "GitHub, skills.sh or runelay",
    sourcePlaceholder: "github.com/… or …/s/…",
    dropNow: "Drop to select",
    upload: "Drop or choose a file",
    uploadHint: "Markdown or TXT · up to 200 KB",
    removeFile: "Remove file",
    invalidFile: "Choose a Markdown or TXT file up to 200 KB.",
    discover: "Find",
    selectAll: "Select all",
    selected: "{count} of {total}",
    empty: "No SKILL.md found.",
    submit: { one: "Add skill", other: "Add {count} skills" },
    progress: "Adding {done} of {total}",
    installedMany: { one: "{count} skill added.", other: "{count} skills added." },
    exists: "already added",
    skipped: { one: "{count} already existed.", other: "{count} already existed." },
    installing: "Adding",
    installed: "{name} added.",
    reach: {
      shared: "The whole team sees it, and the team's agents load this skill.",
      sharedLocked:
        "The whole team sees it, and the team's agents load this skill. Your role can't make it private later: to try it first, choose Only me.",
      restricted: "Only roles with access to the {folder} folder see it, and their agents load this skill.",
      restrictedLocked:
        "Only roles with access to the {folder} folder see it, and their agents load this skill. Your role can't make it private later: to try it first, choose Only me.",
      private: "Only you see it, and only your agents load this skill.",
    },
  },
  share: {
    title: "Share {name} with the team?",
    description: "The team starts seeing and using this skill, and your role can't make it private again.",
    restrictedTitle: "Share {name} with everyone who can see {folder}?",
    restrictedDescription:
      "Roles with access to the folder start seeing and using this skill, and your role can't make it private again.",
    restrictedChanged: "Roles with access to the {folder} folder can see it now.",
    confirm: "Share",
  },
  list: {
    emptyQueryTitle: "No skills matching “{query}”",
    emptyFilterTitle: "No skills with these filters",
    emptyFilterDescription: "Remove a filter or clear them all.",
    emptyTitle: "No skills yet",
    emptyQueryDescription: "Try another term. Search looks at name, description and content.",
    emptyDescription:
      "Add one by link (GitHub, skills.sh or runelay) or upload a Markdown or TXT file. The ones on your computer come with runelay migrate.",
  },
  folders: {
    rowDescription: "Groups the skill with others on the same subject.",
    moved: { one: "{count} skill moved.", other: "{count} skills moved." },
  },
  detail: {
    back: "Skills",
    enable: "Enable {name}",
    disable: "Disable {name}",
  },
  toggle: {
    enabled: "{name} enabled.",
    disabled: "{name} disabled.",
  },
  body: {
    conflict: "The skill changed while you were editing. Check the difference before saving.",
    cancel: "Cancel",
    save: "Save",
    saved: "Skill saved.",
    empty: "No content.",
  },
  files: {
    title: "Files",
    dialogDescription: "Skill file",
  },
};
