import type { CatalogConnectorView, CatalogPageView } from "@runelay/shared";
import { type InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { translate, translateError } from "@/lib/i18n";
import { openPendingTab, sendTab } from "@/lib/oauth-tab";
import { toast } from "@/lib/toast";
import { CATALOG_KEY, type InstallOptions, installConnector } from "@/modules/catalog/api/catalog.api";
import { updateConnector } from "@/modules/catalog/utils/catalog-pages";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { deleteSource, sourcesQuery, startSourceOAuth } from "@/modules/sources/api/sources.api";

export const INSTALL_MUTATION_KEY = ["catalog-install"];

interface InstallVariables {
  tab: Window | null;
  options?: InstallOptions;
}

export const useCatalogActions = (connector: CatalogConnectorView) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const sourceName = connector.sourceName ?? connector.id;

  const signsIn = (options?: InstallOptions) => connector.auth === "oauth" && !options;

  const markInstalled = (installed: boolean, status: CatalogConnectorView["status"] = null) => {
    const change = { installed, sourceName: installed ? sourceName : null, status };
    const snapshot = queryClient.getQueriesData<InfiniteData<CatalogPageView>>({ queryKey: CATALOG_KEY });
    queryClient.setQueriesData<InfiniteData<CatalogPageView>>(
      { queryKey: CATALOG_KEY },
      (catalog) =>
        catalog && { ...catalog, pages: catalog.pages.map((page) => updateConnector(page, connector.id, change)) },
    );
    return snapshot;
  };

  const restore = (snapshot: ReturnType<typeof markInstalled> | undefined) => {
    for (const [key, data] of snapshot ?? []) queryClient.setQueryData(key, data);
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: CATALOG_KEY });
    queryClient.invalidateQueries({ queryKey: sourcesQuery.queryKey });
    queryClient.invalidateQueries({ queryKey: onboardingQuery.queryKey });
  };

  const redirectToLogin = async (name: string, tab: Window | null) => {
    const { authorizationUrl } = await startSourceOAuth(name);
    return sendTab(tab, authorizationUrl);
  };

  const install = useMutation({
    mutationKey: INSTALL_MUTATION_KEY,
    gcTime: 0,
    mutationFn: async ({ tab, options }: InstallVariables) => {
      const source = await installConnector(connector.id, options);
      const redirecting = signsIn(options) && (await redirectToLogin(source.name, tab));
      return { source, redirecting };
    },
    onMutate: ({ options }) =>
      options?.name ? undefined : markInstalled(true, signsIn(options) ? "needs_auth" : "idle"),
    onSuccess: ({ source, redirecting }, { options }) => {
      if (redirecting) return;
      if (source.status === "ok" || (connector.auth !== "api_key" && !options))
        return toast(translate("catalog.toasts.installed", { name: connector.name }));
      toast(source.error ?? translate("catalog.toasts.tokenRejected", { name: connector.name }), "error");
      navigate({ to: "/connectors/$name", params: { name: source.name } });
    },
    onError: (error, { tab, options }, snapshot) => {
      tab?.close();
      restore(snapshot);
      if (!options) toast(translateError(error), "error");
    },
    onSettled: refresh,
  });

  const reconnect = useMutation({
    mutationFn: (tab: Window | null) => redirectToLogin(sourceName, tab),
    onSuccess: (redirecting) => {
      if (!redirecting) toast(translate("catalog.toasts.alreadyConnected", { name: connector.name }));
    },
    onError: (error, tab) => {
      tab?.close();
      toast(translateError(error), "error");
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteSource(sourceName),
    onMutate: () => markInstalled(false),
    onSuccess: () => toast(translate("catalog.toasts.removed", { name: connector.name })),
    onError: (error, _input, snapshot) => {
      restore(snapshot);
      toast(translateError(error), "error");
    },
    onSettled: refresh,
  });

  const startInstall = (options?: InstallOptions, onInstalled?: () => void) =>
    install.mutate({ tab: signsIn(options) ? openPendingTab() : null, options }, { onSuccess: onInstalled });
  const startReconnect = () => reconnect.mutate(openPendingTab());
  return { sourceName, install, reconnect, remove, startInstall, startReconnect };
};
