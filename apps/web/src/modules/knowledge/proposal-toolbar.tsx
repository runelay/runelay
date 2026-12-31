import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";
import { FilterGroup } from "./filter-group";
import { FilterPopover } from "./filter-popover";
import { PROPOSAL_STATE_VALUES, type ProposalSearch } from "./proposal-search";
import { PROPOSAL_STATES } from "./proposal-status";

interface ProposalToolbarProps {
  search: ProposalSearch;
  onChange: (fields: Partial<ProposalSearch>) => void;
}

export function ProposalToolbar({ search, onChange }: ProposalToolbarProps) {
  const t = useT();
  return (
    <div data-mobile-filters className="flex min-w-0 items-center gap-2">
      <SearchField
        className="min-w-0 flex-1"
        value={search.query ?? ""}
        placeholder={t("knowledge.searchProposals")}
        clearLabel={t("memory.page.clearSearch")}
        maxLength={200}
        onSearch={(query) => onChange({ query: query || undefined })}
      />
      <FilterPopover
        active={Boolean(search.kind || search.state)}
        onClear={() => onChange({ state: undefined, kind: undefined })}
      >
        <FilterGroup
          label={t("knowledge.state")}
          value={search.state}
          options={PROPOSAL_STATE_VALUES.map((value) => ({
            value,
            icon: PROPOSAL_STATES[value].icon,
            ink: PROPOSAL_STATES[value].ink,
            label: t(value === "pending" ? "knowledge.pendingReview" : `knowledge.${value}`),
          }))}
          onChange={(state) => onChange({ state })}
        />
        <FilterGroup
          label={t("knowledge.kind")}
          value={search.kind}
          options={[
            { value: "memory", icon: RailBookIcon, label: t("knowledge.memory") },
            { value: "skill", icon: PanelSkillsIcon, label: t("knowledge.skill") },
          ]}
          onChange={(kind) => onChange({ kind })}
        />
      </FilterPopover>
    </div>
  );
}
