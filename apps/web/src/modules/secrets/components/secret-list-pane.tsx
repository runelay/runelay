import { Add01Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { type Page, PERSONAL_VAULT, type SecretType, type SecretVaultView, type SecretView } from "@runelay/shared";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { Skeleton } from "@/components/ui/display/skeleton";
import { UI_SPRING } from "@/components/ui/display/spring";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { SecretListFilter } from "@/modules/secrets/api/secrets.api";
import { groupByVault } from "@/modules/secrets/utils/group-by-vault";
import { SecretGroupHeading } from "./secret-group-heading";
import { SecretListItem } from "./secret-list-item";
import { SecretTypeFilter } from "./secret-type-filter";
import { SecretVaultDialog } from "./secret-vault-dialog";

interface SecretListPaneProps {
  filter: SecretListFilter;
  vault?: SecretVaultView;
  list: UseInfiniteQueryResult<InfiniteData<Page<SecretView>>>;
  secrets: SecretView[];
  selectedId?: string;
  opened: boolean;
  onSearch: (q: string) => void;
  onTypeChange: (type?: SecretType) => void;
  onCreate?: () => void;
}

const PLACEHOLDERS = [0, 1, 2, 3, 4, 5, 6];

export function SecretListPane({
  filter,
  vault,
  list,
  secrets,
  selectedId,
  opened,
  onSearch,
  onTypeChange,
  onCreate,
}: SecretListPaneProps) {
  const t = useT();
  const [editingVault, setEditingVault] = useState(false);

  return (
    <div className="contents">
      <header className="flex items-center gap-1.5 px-3 pt-3 pb-1.5 lg:px-2.5 lg:pt-2.5">
        <h1 className="sr-only">{t("secrets.title")}</h1>
        <div className="relative min-w-0 flex-1">
          <SearchField
            key={filter.vault ?? "all"}
            value={filter.q ?? ""}
            onSearch={onSearch}
            placeholder={t("secrets.list.search")}
            className="[&_input]:rounded-lg [&_input]:pr-11 sm:[&_input]:h-8 sm:[&_input]:pr-9"
          />
          <SecretTypeFilter
            value={filter.type}
            onChange={onTypeChange}
            className="absolute top-1/2 right-0 size-11 -translate-y-1/2 sm:right-0.5 sm:size-7"
          />
        </div>
        {onCreate && (
          <IconAction
            icon={Add01Icon}
            label={t("secrets.newSecret")}
            variant="default"
            onClick={onCreate}
            className="size-11 rounded-lg sm:size-8"
          />
        )}
      </header>
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--island-space,0px))]">
        {list.isPending ? (
          <div className="flex flex-col gap-px pt-2" aria-busy="true">
            {PLACEHOLDERS.map((item) => (
              <div key={item} className="flex h-11 items-center gap-2.5 px-2">
                <Skeleton className="size-7.5 rounded-md" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-2.5 w-2/3" />
                  <Skeleton className="h-2 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : list.isError && !list.data ? (
          <div role="alert" className="m-auto flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-[13px] text-muted-foreground">{t("secrets.loadFailed")}</p>
            <Button variant="glass" size="sm" onClick={() => list.refetch()}>
              {t("secrets.retry")}
            </Button>
          </div>
        ) : secrets.length === 0 ? (
          <div className="m-auto flex flex-col gap-1 p-6 text-center">
            <p className="text-[13px] font-semibold">{t("secrets.list.nothingTitle")}</p>
            <p className="text-xs text-pretty text-muted-foreground">{t("secrets.list.nothingDescription")}</p>
          </div>
        ) : (
          <div className={cn("flex flex-col transition-opacity duration-200", list.isPlaceholderData && "opacity-60")}>
            {groupByVault(secrets).map(({ vaultId, vaultName, secrets: items }) => (
              <section key={vaultId ?? PERSONAL_VAULT}>
                <SecretGroupHeading
                  label={vaultName ?? t("secrets.vaults.personal")}
                  action={
                    vault?.canManage && (
                      <IconAction
                        icon={Settings02Icon}
                        label={t("secrets.vaults.edit")}
                        onClick={() => setEditingVault(true)}
                        className="size-11 text-muted-foreground sm:size-6"
                      />
                    )
                  }
                />
                <ul className="flex flex-col gap-px">
                  <AnimatePresence initial={false} mode="popLayout">
                    {items.map((secret) => (
                      <m.li
                        key={secret.id}
                        layout="position"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ ...UI_SPRING, mass: 0.7 }}
                      >
                        <SecretListItem secret={secret} active={secret.id === selectedId} opened={opened} />
                      </m.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
            <LoadMoreSentinel
              active={Boolean(list.hasNextPage)}
              busy={list.isFetchingNextPage}
              onReach={() => list.fetchNextPage()}
            />
          </div>
        )}
      </div>
      {vault?.canManage && (
        <SecretVaultDialog key={vault.id} open={editingVault} onOpenChange={setEditingVault} vault={vault} />
      )}
    </div>
  );
}
