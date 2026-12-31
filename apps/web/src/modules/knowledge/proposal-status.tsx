import { Cancel01Icon, Clock01Icon, PencilEdit02Icon, Tick02Icon, Undo02Icon } from "@hugeicons/core-free-icons";
import type { KnowledgeProposal } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { INK } from "./ink";
import { StatusBadge } from "./status-badge";

export const PROPOSAL_STATES = {
  pending: {
    icon: Clock01Icon,
    surface: "bg-warning/15",
    ink: INK.warning,
  },
  approved: {
    icon: Tick02Icon,
    surface: "bg-success/12",
    ink: INK.success,
  },
  rejected: {
    icon: Cancel01Icon,
    surface: "bg-destructive/10",
    ink: INK.destructive,
  },
  draft: { icon: PencilEdit02Icon, surface: "bg-foreground/[0.065]", ink: "text-foreground/80" },
  withdrawn: { icon: Undo02Icon, surface: "bg-foreground/5", ink: "text-muted-foreground" },
};

export function ProposalStatus({ row }: { row: Pick<KnowledgeProposal, "state" | "reviewerOrigin"> }) {
  const t = useT();
  const { state, reviewerOrigin } = row;
  const decided = reviewerOrigin === "agent" && (state === "approved" || state === "rejected");
  return (
    <StatusBadge
      {...PROPOSAL_STATES[state]}
      label={t(
        decided ? `knowledge.${state}ByAgent` : state === "pending" ? "knowledge.pendingReview" : `knowledge.${state}`,
      )}
    />
  );
}
