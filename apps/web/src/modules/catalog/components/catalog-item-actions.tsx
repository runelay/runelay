import type { CatalogConnectorView } from "@runelay/shared";
import { useIsMutating } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { INSTALL_MUTATION_KEY, useCatalogActions } from "@/modules/catalog/hooks/use-catalog-actions";
import { ConnectorDetailsDialog } from "./connector-details-dialog";
import { InstallConnectorButton } from "./install-connector-button";
import { InstallConnectorDialog } from "./install-connector-dialog";
import { InstalledConnectorMenu } from "./installed-connector-menu";

interface CatalogItemActionsProps {
  connector: CatalogConnectorView;
  viewing: boolean;
  onViewingChange: (viewing: boolean) => void;
  prominent?: boolean;
}

export function CatalogItemActions({
  connector,
  viewing,
  onViewingChange,
  prominent = false,
}: CatalogItemActionsProps) {
  const t = useT();
  const actions = useCatalogActions(connector);
  const installing = useIsMutating({ mutationKey: INSTALL_MUTATION_KEY }) > 0;
  const needsLogin = connector.installed && connector.status === "needs_auth";
  const [asking, setAsking] = useState(false);
  const [newAccount, setNewAccount] = useState(false);
  const state = needsLogin ? "login" : connector.installed ? "installed" : "available";

  const ask = (another: boolean) => {
    actions.install.reset();
    setNewAccount(another);
    setAsking(true);
  };
  const onInstall = () => (connector.auth === "api_key" ? ask(false) : actions.startInstall());
  const useToken = connector.tokenAlternative ? () => ask(false) : undefined;

  return (
    <>
      <AnimatePresence initial={false} mode="popLayout">
        <m.div
          key={state}
          className="flex items-center gap-1"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ type: "spring", stiffness: 480, damping: 32, mass: 0.6 }}
        >
          {state === "login" && (
            <Button
              variant="glass"
              size="sm"
              loading={actions.reconnect.isPending}
              disabled={installing}
              onClick={actions.startReconnect}
            >
              {t("catalog.finishLogin")}
            </Button>
          )}
          {state === "available" ? (
            <InstallConnectorButton
              name={connector.name}
              pending={installing}
              prominent={prominent}
              onInstall={onInstall}
              onUseToken={useToken}
            />
          ) : (
            <InstalledConnectorMenu
              connector={connector}
              actions={actions}
              onUseToken={needsLogin ? useToken : undefined}
              onAddKeyAccount={() => ask(true)}
            />
          )}
        </m.div>
      </AnimatePresence>
      <ConnectorDetailsDialog
        name={connector.name}
        description={connector.description}
        open={viewing}
        disabled={installing}
        onOpenChange={onViewingChange}
        onConnect={() => {
          onViewingChange(false);
          onInstall();
        }}
      />
      <InstallConnectorDialog
        connector={connector}
        open={asking}
        newAccount={newAccount}
        pending={actions.install.isPending}
        error={actions.install.error}
        onOpenChange={setAsking}
        onSubmit={(options) => actions.startInstall(options, () => setAsking(false))}
      />
    </>
  );
}
