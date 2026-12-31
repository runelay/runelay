import { PERSONAL_VAULT, SECRET_TYPES, type SecretView } from "@runelay/shared";
import { canShare } from "@runelay/shared/share-crypto";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { MobileCreateButton, useMobileAction } from "@/components/layout/mobile-create-button";
import { Button } from "@/components/ui/action/button";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { useVerifiedData } from "@/lib/use-verified-data";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { meQuery } from "@/modules/auth/api/session.api";
import { protectionQuery } from "@/modules/protection/api/protection.api";
import { secretVaultsQuery } from "@/modules/secrets/api/secret-vaults.api";
import { secretsQuery } from "@/modules/secrets/api/secrets.api";
import { SecretCreateDialog } from "@/modules/secrets/components/secret-create-dialog";
import { SecretDetailPane } from "@/modules/secrets/components/secret-detail-pane";
import { SecretDetailSkeleton } from "@/modules/secrets/components/secret-detail-skeleton";
import { SecretEmpty } from "@/modules/secrets/components/secret-empty";
import { SecretFrame } from "@/modules/secrets/components/secret-frame";
import { SecretListPane } from "@/modules/secrets/components/secret-list-pane";
import { SecretTypeTile } from "@/modules/secrets/components/secret-type-tile";
import { SecretVaultTile } from "@/modules/secrets/components/secret-vault-tile";
import { SecretsSkeleton } from "@/modules/secrets/components/secrets-skeleton";
import { vaultParam } from "@/modules/secrets/utils/secret-cache";
import { shareSettingsQuery } from "@/modules/shares/api/shares.api";
import { ImportLinkDialog } from "@/modules/shares/components/import-link-dialog";

const validateSearch = searchValidator((search: RawSearch) => ({
  vault: searchString(search.vault),
  q: searchString(search.q),
  type: searchEnum(SECRET_TYPES, search.type),
  item: searchString(search.item),
}));

export const Route = createFileRoute("/_app/secrets/")({
  validateSearch,
  loaderDeps: ({ search: { vault, q, type } }) => ({ vault, q, type }),
  loader: ({ context: { queryClient }, deps }) => {
    void queryClient.prefetchQuery(secretVaultsQuery);
    void queryClient.prefetchQuery(ownApiKeysQuery());
    void queryClient.prefetchQuery(shareSettingsQuery);
    void queryClient.prefetchQuery(protectionQuery);
    void queryClient.prefetchInfiniteQuery(secretsQuery(deps));
  },
  pendingComponent: SecretsSkeleton,
  errorComponent: RouteError,
  component: SecretsPage,
});

function SecretsPage() {
  const t = useT();
  const navigate = useNavigate({ from: Route.fullPath });
  const { item, ...filter } = Route.useSearch();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { mobile, dock } = useMobileAction();
  const session = useVerifiedData(useQuery(meQuery));
  const vaultQuery = useQuery(secretVaultsQuery);
  const verifiedVaults = useVerifiedData(vaultQuery);
  const vaultsView = mobile ? session && verifiedVaults : vaultQuery.data;
  const list = useInfiniteQuery({
    ...secretsQuery(filter),
    placeholderData: (previous, query) =>
      (query?.queryKey[2] as { vault?: string } | undefined)?.vault === filter.vault
        ? keepPreviousData(previous)
        : undefined,
  });
  const vaults = vaultsView?.vaults ?? [];
  const vault = vaults.find(({ id }) => id === filter.vault);
  const personal = filter.vault === PERSONAL_VAULT;
  const secrets = list.data?.pages.flatMap((page) => page.items) ?? [];
  const selectedId = item ?? secrets[0]?.id;
  const filtered = Boolean(filter.q || filter.type);
  const canCreate = mobile
    ? Boolean(session && vaultsView && (!filter.vault || personal || vault?.level === "edit"))
    : !vault || vault.level === "edit";
  if (creating && mobile && !canCreate) setCreating(false);
  const openCreate = () => {
    setAttempt((count) => count + 1);
    setCreating(true);
  };
  const create = canCreate && dock === undefined ? openCreate : undefined;

  const select = (id?: string) => navigate({ search: (prev) => ({ ...prev, item: id }), replace: true });

  const showCreated = ({ id, vaultId }: SecretView) =>
    navigate({ search: { vault: filter.vault && vaultParam(vaultId), item: id }, replace: true, ignoreBlocker: true });

  const emptyCopy = () => {
    if (personal)
      return { title: t("secrets.empty.personalTitle"), description: t("secrets.empty.personalDescription") };
    if (!vault) return { title: t("secrets.empty.title"), description: t("secrets.empty.description") };
    return {
      title: t("secrets.empty.vaultTitle", { name: vault.name }),
      description: t(canCreate ? "secrets.empty.vaultDescription" : "secrets.empty.readOnlyDescription"),
    };
  };

  const emptyIcon = !filter.vault ? (
    <SecretTypeTile type="key" size="lg" />
  ) : (
    <SecretVaultTile color={vault?.color} size="lg" />
  );
  const showEmpty = list.isSuccess && !list.isPlaceholderData && secrets.length === 0 && !filtered && !item;
  const vaultGone = Boolean(filter.vault && !personal && !vault && vaultsView && list.isError);

  if (vaultGone) {
    return (
      <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="flex max-w-xs flex-col gap-1">
          <h1 className="text-sm font-semibold">{t("secrets.vaults.goneTitle")}</h1>
          <p className="text-[13px] text-pretty text-muted-foreground">{t("secrets.vaults.goneDescription")}</p>
        </div>
        <Button variant="glass" onClick={() => navigate({ search: {}, replace: true })} className="h-11 sm:h-8">
          {t("secrets.vaults.goneAction")}
        </Button>
      </div>
    );
  }

  return (
    <div className="contents">
      {canCreate && !item && dock !== undefined && (
        <MobileCreateButton aria-label={t("secrets.newSecret")} onClick={openCreate} />
      )}
      <SecretFrame
        listLabel={t("secrets.list.label")}
        detailLabel={t("secrets.detail.label")}
        opened={Boolean(item)}
        empty={showEmpty ? <SecretEmpty icon={emptyIcon} {...emptyCopy()} onCreate={create} /> : undefined}
        list={
          <SecretListPane
            filter={filter}
            vault={vault}
            list={list}
            secrets={secrets}
            selectedId={selectedId}
            opened={Boolean(item)}
            onSearch={(q) =>
              navigate({ search: (prev) => ({ ...prev, q: q || undefined, item: undefined }), replace: true })
            }
            onTypeChange={(type) => navigate({ search: (prev) => ({ ...prev, type, item: undefined }), replace: true })}
            onCreate={create}
          />
        }
        detail={
          selectedId ? (
            <SecretDetailPane
              key={selectedId}
              id={selectedId}
              listed={secrets.find(({ id }) => id === selectedId)}
              vaults={vaults}
              onBack={() => select(undefined)}
              onClose={() => select(undefined)}
            />
          ) : (
            list.isPending && <SecretDetailSkeleton />
          )
        }
      />
      <SecretCreateDialog
        key={attempt}
        open={creating}
        onOpenChange={setCreating}
        vaultId={vault?.level === "edit" ? vault.id : null}
        vaults={vaults}
        onCreated={showCreated}
        onImport={
          canShare()
            ? () => {
                setCreating(false);
                setImporting(true);
              }
            : undefined
        }
      />
      <ImportLinkDialog kind="secret" open={importing} onOpenChange={setImporting} />
    </div>
  );
}
