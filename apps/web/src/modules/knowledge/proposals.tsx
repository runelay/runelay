import { Add01Icon, FileValidationIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeProposalSummary } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { TABLE_BODY, TABLE_FRAME } from "@/components/ui/data/table-surface";
import { EmptyState } from "@/components/ui/display/empty-state";
import { PageHeader } from "@/components/ui/display/page-header";
import { TextBone } from "@/components/ui/display/text-bone";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { useCan } from "@/modules/teams/hooks/use-can";
import { useCapabilities } from "./api";
import { KnowledgePageEnd, useKnowledgePages } from "./knowledge-pages";
import { LibraryRowsSkeleton } from "./library-rows";
import { Notice } from "./notice";
import { ProposalEditor } from "./proposal-editor";
import { ProposalRow } from "./proposal-row";
import type { ProposalSearch } from "./proposal-search";
import { ProposalSettings } from "./proposal-settings";
import { ProposalToolbar } from "./proposal-toolbar";

const path = "/knowledge/proposals";

interface ProposalsProps {
  search: ProposalSearch;
  onChange: (fields: Partial<ProposalSearch>) => void;
}

export function Proposals({ search, onChange }: ProposalsProps) {
  const t = useT();
  const caps = useCapabilities();
  const memories = useCan("memories.write");
  const skills = useCan("skills.write");
  const manage = useCan("organization.settings");
  const [creating, setCreating] = useState(false);
  const filters = { state: search.state, q: search.query, kind: search.kind };
  const query = useKnowledgePages<KnowledgeProposalSummary>(path, filters);
  const total = query.data?.pages[0]?.total;
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const filtered = !!(search.query || search.state || search.kind);
  return (
    <section className={`${SENSITIVE_CLASS} flex min-w-0 flex-col gap-2 lg:gap-5`}>
      <PageHeader
        title={t("knowledge.proposals")}
        description={
          total === undefined ? (
            <TextBone className="w-24" />
          ) : (
            t(total === 1 ? "knowledge.proposalOne" : "knowledge.proposalTotal", { count: total })
          )
        }
        actions={
          <>
            {caps?.requireReview && (memories || skills) && (
              <Dialog
                open={creating}
                onOpenChange={setCreating}
                icon={FileValidationIcon}
                title={t("knowledge.createProposal")}
                contentClassName="sm:max-w-xl"
                bodyClassName={`${SENSITIVE_CLASS} text-[13px]`}
                trigger={
                  <Button type="button" size="sm" className="max-sm:min-h-11">
                    <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} aria-hidden />
                    {t("knowledge.createProposal")}
                  </Button>
                }
              >
                <ProposalEditor onSaved={() => setCreating(false)} />
              </Dialog>
            )}
            {caps?.canManage && manage && <ProposalSettings caps={caps} />}
          </>
        }
      />
      <div className="flex min-w-0 flex-col gap-2 lg:gap-4">
        <ProposalToolbar search={search} onChange={onChange} />
        {query.isPending ? (
          <LibraryRowsSkeleton />
        ) : query.isError && !query.isFetchNextPageError ? (
          <Notice query={query} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={FileValidationIcon}
            title={t(filtered ? "knowledge.noProposalMatches" : "knowledge.emptyProposals")}
            description={t(filtered ? "knowledge.changeFilters" : "knowledge.waitProposal")}
          />
        ) : (
          <>
            <div className={TABLE_FRAME}>
              <ul className={TABLE_BODY}>
                {rows.map((row) => (
                  <li key={`${row.id}:${row.updatedAt}`} className="list-row-lazy min-w-0">
                    <ProposalRow row={row} />
                  </li>
                ))}
              </ul>
            </div>
            <KnowledgePageEnd key={query.data?.pages.length} query={query} />
          </>
        )}
      </div>
    </section>
  );
}
