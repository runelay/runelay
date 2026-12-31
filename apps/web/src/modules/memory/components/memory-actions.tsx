import { Add01Icon, ListViewIcon, NeuralNetworkIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { createPortal } from "react-dom";
import { MobileCreateButton, useMobileAction } from "@/components/layout/mobile-create-button";
import { HideNamesToggle } from "@/components/ui/action/hide-names-toggle";
import { PageActions } from "@/components/ui/display/page-header";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";
import { MEMORY_VIEW_SWITCH, type MemoryPageView } from "@/modules/memory/constants/memory.constants";

interface MemoryActionsProps {
  canWrite: boolean;
  view: MemoryPageView;
  onViewChange: (view: MemoryPageView) => void;
  onCreate: () => void;
}

export function MemoryActions({ canWrite, view, onViewChange, onCreate }: MemoryActionsProps) {
  const t = useT();
  const { mobile, dock } = useMobileAction();
  const options = [
    { value: "list", label: t("memory.view.list"), icon: ListViewIcon },
    { value: "graph", label: t("memory.view.graph"), icon: NeuralNetworkIcon },
  ] as const;
  if (mobile)
    return (
      <>
        {dock &&
          createPortal(
            <div className="px-1 py-1">
              <SegmentedControl
                fullWidth
                className="h-10 min-h-10 sm:min-h-10 [&>button]:px-1"
                label={t("memory.view.label")}
                value={view}
                options={options}
                onChange={(next) => {
                  onViewChange(next);
                  dock.close();
                }}
              />
            </div>,
            dock.leading,
          )}
        {canWrite && <MobileCreateButton aria-label={t("memory.page.create")} onClick={onCreate} />}
      </>
    );
  const graph = view === "graph";
  const compact = graph ? "max-sm:sr-only" : undefined;

  return (
    <PageActions className={graph ? "contents" : "flex min-w-0 flex-wrap items-center gap-2"}>
      <HideNamesToggle />
      <SegmentedControl
        label={t("memory.view.label")}
        className={MEMORY_VIEW_SWITCH}
        value={view}
        onChange={onViewChange}
        options={options}
      />
      {canWrite && (
        <MobileCreateButton
          aria-label={t("memory.page.create")}
          data-mobile-create
          onClick={onCreate}
          size={graph ? "default" : "sm"}
          className={graph ? "max-sm:size-11" : undefined}
        >
          <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} aria-hidden />
          <span className={compact}>{t("memory.page.create")}</span>
        </MobileCreateButton>
      )}
    </PageActions>
  );
}
