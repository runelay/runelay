import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { skillsMessages as ptBR } from "./i18n.pt-BR";

export const skillsMessages: MessagesShape<typeof ptBR> = {
  page: {
    title: "技能",
    search: "搜索技能",
    loadFailed: "无法加载技能。",
    total: { one: "{count} 个技能", other: "{count} 个技能" },
  },
  add: {
    action: "添加技能",
    description: "使用公开链接、上传文件或在此编写。",
    method: "导入方式",
    fileTab: "文件",
    linkTab: "链接",
    writeTab: "编写",
    fallbackSlug: "skill",
    descriptionHint: "智能体根据此内容决定何时加载该技能。",
    bodyPlaceholder: "用 Markdown 描述智能体应该做什么",
    source: "GitHub、skills.sh 或 runelay",
    sourcePlaceholder: "github.com/… 或 …/s/…",
    dropNow: "松开以选择",
    upload: "拖放或选择文件",
    uploadHint: "Markdown 或 TXT · 最大 200 KB",
    removeFile: "移除文件",
    invalidFile: "请选择不超过 200 KB 的 Markdown 或 TXT 文件。",
    discover: "查找",
    selectAll: "全选",
    selected: "{count} / {total}",
    empty: "未找到 SKILL.md。",
    submit: { one: "添加技能", other: "添加 {count} 个技能" },
    progress: "正在添加 {done} / {total}",
    installedMany: { one: "已添加 {count} 个技能。", other: "已添加 {count} 个技能。" },
    exists: "已存在",
    skipped: { one: "{count} 个已存在。", other: "{count} 个已存在。" },
    installing: "正在添加",
    installed: "已添加 {name}。",
    reach: {
      shared: "整个团队都能看到，团队的智能体会加载这个技能。",
      sharedLocked:
        "整个团队都能看到，团队的智能体会加载这个技能。你的角色之后无法将其设为私有：想先试用，请选择“仅自己”。",
      restricted: "只有可访问文件夹 {folder} 的角色能看到，他们的智能体会加载这个技能。",
      restrictedLocked:
        "只有可访问文件夹 {folder} 的角色能看到，他们的智能体会加载这个技能。你的角色之后无法将其设为私有：想先试用，请选择“仅自己”。",
      private: "只有你能看到，只有你的智能体会加载这个技能。",
    },
  },
  share: {
    title: "与团队共享 {name}？",
    description: "团队将可以查看并使用这个技能，而你的角色无法再将其设为私有。",
    restrictedTitle: "与可查看文件夹 {folder} 的成员共享 {name}？",
    restrictedDescription: "可访问该文件夹的角色将可以查看并使用这个技能，而你的角色无法再将其设为私有。",
    restrictedChanged: "现在可访问文件夹 {folder} 的角色都能看到它。",
    confirm: "共享",
  },
  list: {
    emptyQueryTitle: "没有与“{query}”匹配的技能",
    emptyFilterTitle: "没有符合这些筛选条件的技能",
    emptyFilterDescription: "移除某个筛选条件或全部清除。",
    emptyTitle: "还没有技能",
    emptyQueryDescription: "换个关键词试试。搜索范围包括名称、描述和内容。",
    emptyDescription:
      "通过链接（GitHub、skills.sh 或 runelay）添加，或上传 Markdown 或 TXT 文件。电脑上的技能可用 runelay migrate 导入。",
  },
  folders: {
    rowDescription: "将该技能与同主题的其他技能归为一组。",
    moved: { one: "已移动 {count} 个技能。", other: "已移动 {count} 个技能。" },
  },
  detail: {
    back: "技能",
    enable: "启用 {name}",
    disable: "停用 {name}",
  },
  toggle: {
    enabled: "已启用 {name}。",
    disabled: "已停用 {name}。",
  },
  body: {
    conflict: "编辑期间该技能已发生变化。保存前请先查看差异。",
    cancel: "取消",
    save: "保存",
    saved: "技能已保存。",
    empty: "暂无内容。",
  },
  files: {
    title: "文件",
    dialogDescription: "技能文件",
  },
};
