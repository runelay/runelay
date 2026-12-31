import {
  AddCircleIcon,
  Archive02Icon,
  ArrowDataTransferHorizontalIcon,
  Clock01Icon,
  FileValidationIcon,
  PencilEdit02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { KnowledgeEvent } from "@runelay/shared";
import type { MessageKey, Translator } from "@/lib/i18n/translate";
import { INK } from "./ink";
import type { TimelineEvent } from "./timeline-search";

interface Look {
  icon: IconSvgElement;
  ink?: string;
}

export const TIMELINE_EVENTS: Record<TimelineEvent, Look & { label: MessageKey }> = {
  created: { icon: AddCircleIcon, ink: INK.success, label: "knowledge.eventKinds.created" },
  edited: { icon: PencilEdit02Icon, label: "knowledge.eventKinds.edited" },
  decision: { icon: ArrowDataTransferHorizontalIcon, ink: INK.warning, label: "knowledge.eventKinds.decision" },
};

type Line = Look & { text: MessageKey; verb?: MessageKey };

const FALLBACK: Line = { icon: Clock01Icon, text: "knowledge.lines.other" };

const LINES: Record<string, Line> = {
  created: { ...TIMELINE_EVENTS.created, text: "knowledge.lines.created", verb: "knowledge.verbs.created" },
  edited: { ...TIMELINE_EVENTS.edited, text: "knowledge.lines.edited", verb: "knowledge.verbs.edited" },
  review: { icon: FileValidationIcon, text: "knowledge.lines.review" },
  decision: { ...TIMELINE_EVENTS.decision, text: "knowledge.lines.decision", verb: "knowledge.verbs.decision" },
  "decision.supersede": {
    ...TIMELINE_EVENTS.decision,
    text: "knowledge.lines.supersede",
    verb: "knowledge.verbs.supersede",
  },
  "decision.confirm": {
    icon: Tick02Icon,
    ink: INK.success,
    text: "knowledge.lines.confirm",
    verb: "knowledge.verbs.confirm",
  },
  "decision.review": {
    icon: Clock01Icon,
    ink: INK.warning,
    text: "knowledge.lines.askReview",
    verb: "knowledge.verbs.askReview",
  },
  "decision.archive": { icon: Archive02Icon, text: "knowledge.lines.archive", verb: "knowledge.verbs.archive" },
  "decision.exception": {
    icon: Clock01Icon,
    ink: INK.warning,
    text: "knowledge.lines.exception",
    verb: "knowledge.verbs.exception",
  },
  "review.approved": { icon: FileValidationIcon, ink: INK.success, text: "knowledge.lines.approved" },
  "review.rejected": { icon: FileValidationIcon, ink: INK.destructive, text: "knowledge.lines.rejected" },
};

export function actorOf(name: string | null, byAgent: boolean, t: Translator) {
  if (byAgent) return name ? t("knowledge.actors.agentOf", { name }) : t("knowledge.actors.anAgent");
  return name ?? t("knowledge.actors.someone");
}

export const authorOf = ({ actorName, byAgent }: KnowledgeEvent, t: Translator) => actorOf(actorName, byAgent, t);

export function lineOf(row: KnowledgeEvent) {
  return LINES[`${row.event}.${row.outcome}`] ?? LINES[row.event] ?? FALLBACK;
}

export function eventLine(row: KnowledgeEvent, t: Translator) {
  const { icon, ink, text } = lineOf(row);
  return { icon, ink, text: t(text, { who: authorOf(row, t) }) };
}

export function byDay(rows: KnowledgeEvent[]) {
  const days: { key: string; at: string; rows: KnowledgeEvent[] }[] = [];
  for (const row of rows) {
    const key = new Date(row.at).toDateString();
    const last = days.at(-1);
    if (last?.key === key) last.rows.push(row);
    else days.push({ key, at: row.at, rows: [row] });
  }
  return days;
}
