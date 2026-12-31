import {
  Add01Icon,
  FileImportIcon,
  Folder01Icon,
  LockIcon,
  PlugSocketIcon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { Link, type LinkOptions, linkOptions, useLocation } from "@tanstack/react-router";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { AnimatedCount } from "@/components/ui/display/animated-count";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Popover } from "@/components/ui/overlay/popover";
import { Sheet } from "@/components/ui/overlay/sheet";
import { useT } from "@/lib/i18n";
import { useVerifiedData } from "@/lib/use-verified-data";
import { cn } from "@/lib/utils";
import { meQuery } from "@/modules/auth/api/session.api";
import { useRefreshSources } from "@/modules/catalog/components/refresh-sources-button";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { MemoryFolderDialog } from "@/modules/memory/components/memory-folder-dialog";
import { MemoryFolderList } from "@/modules/memory/components/memory-folder-section";
import { useActiveMemoryFolder } from "@/modules/memory/hooks/use-active-memory-folder";
import { secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { secretVaultsQuery } from "@/modules/secrets/api/secret-vaults.api";
import { SecretVaultList } from "@/modules/secrets/components/secret-nav-section";
import { SecretVaultDialog } from "@/modules/secrets/components/secret-vault-dialog";
import { useActiveVault } from "@/modules/secrets/hooks/use-active-vault";
import { AddSourceDialog } from "@/modules/sources/components/add-source-dialog";
import { ImportDialog } from "@/modules/sources/components/import-dialog";
import type { ActionTarget } from "./mobile-create-button";
import { NavTotal } from "./nav-total";
import type { NavCategory, NavTotalKind } from "./nav.types";
import { PanelAllSecretsIcon, PanelRequestsIcon } from "./panel-icons";

const row =
  "flex w-full min-h-11 items-center gap-2.5 px-3 text-[13px] font-medium rounded-xl text-left text-foreground hover:bg-foreground/5 focus-visible:bg-foreground/10 outline-none pressable";
export const mobileMenuStyle = "w-60 rounded-2xl border-0 bg-panel/95 p-1.5 backdrop-blur-xl";
export type MobilePanel = "more" | "actions" | "add" | "folders" | "vaults" | "custom" | "import";

interface Shortcut {
  label: string;
  icon: IconSvgElement;
  link: LinkOptions;
  active: boolean;
  count?: number;
  total?: NavTotalKind;
}

export function MobileShortcuts({
  category,
  actionRef,
  current,
  show,
  close,
}: {
  category: NavCategory;
  current: MobilePanel | null;
  show: (name: MobilePanel) => void;
  close: () => void;
  actionRef: (target: ActionTarget | null) => void;
}) {
  const t = useT();
  const { pathname, search } = useLocation();
  const leading = useRef<HTMLDivElement>(null);
  const attach = useCallback(
    (node: HTMLDivElement | null) =>
      actionRef(node && leading.current ? { leading: leading.current, node, close } : null),
    [actionRef, close],
  );
  const menu = current === "actions" || current === "add";
  const refresh = useRefreshSources();
  const path = pathname.replace(/\/$/, "");
  const installed = path.startsWith("/connectors/") || (search as { tab?: string }).tab === "installed";
  const { folder } = useActiveMemoryFolder();
  const { onRequests, vault } = useActiveVault();
  const requests = useQuery({ ...secretRequestsQuery, enabled: Boolean(category.showSecretVaults) });
  const me = useVerifiedData(useQuery(meQuery));
  const canConnect = category.showInstalled && me?.organization.permissions.includes("connections.create");
  if (!canConnect && (current === "custom" || current === "import" || current === "add")) close();
  const items: Shortcut[] = category.showSecretVaults
    ? [
        {
          label: t("secrets.all"),
          icon: PanelAllSecretsIcon,
          link: linkOptions({ to: "/secrets", search: {} }),
          active: !onRequests && !vault,
        },
        {
          label: t("secrets.requests.title"),
          icon: PanelRequestsIcon,
          link: linkOptions({ to: "/secrets/requests" }),
          active: onRequests,
          count: me && requests.isSuccess ? requests.data.items.length : 0,
        },
      ]
    : category.sections.flatMap(({ items }) =>
        items
          .filter((item) => !item.permission || me?.organization.permissions.includes(item.permission))
          .map(({ label, link, icon, alsoActiveOn, total }) => ({
            label: t(label),
            icon,
            link,
            total,
            active: category.showInstalled
              ? installed === (label === "layout.nav.installed")
              : !folder &&
                (path === link.to ||
                  path.startsWith(`${link.to}/`) ||
                  Boolean(alsoActiveOn && path.startsWith(alsoActiveOn))),
          })),
      );

  return (
    <>
      <Popover
        open={menu}
        onOpenChange={(next) => (next ? show("actions") : close())}
        side="top"
        sideOffset={8}
        align="end"
        fitViewport
        className={mobileMenuStyle}
        trigger={
          <button
            type="button"
            data-mobile-actions-trigger
            aria-label={t("layout.nav.actions")}
            className="mobile-glass grid w-[var(--nav-height)] shrink-0 place-items-center rounded-full text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <HugeiconsIcon
              icon={Add01Icon}
              aria-hidden
              size={24}
              strokeWidth={2}
              className={cn("motion-safe:transition-transform motion-safe:duration-200", menu && "rotate-45")}
            />
          </button>
        }
      >
        <nav data-mobile-shortcuts aria-label={t(category.label)} className="flex flex-col">
          {current === "add" ? (
            <>
              <button type="button" className={row} onClick={() => show("custom")}>
                <HugeiconsIcon aria-hidden icon={PlugSocketIcon} size={18} />
                {t("catalog.customConnection")}
              </button>
              <button type="button" className={row} onClick={() => show("import")}>
                <HugeiconsIcon aria-hidden icon={FileImportIcon} size={18} />
                {t("catalog.importFromClient")}
              </button>
            </>
          ) : (
            <>
              <div ref={leading} className="contents" />
              {items.map(({ label, link, active, count, total, icon }) => (
                <Link
                  key={label}
                  {...link}
                  search={
                    active && path === link.to && (path === "/connectors" || path === "/memory" || path === "/skills")
                      ? true
                      : link.search
                  }
                  state={active && path === link.to ? true : undefined}
                  activeOptions={{ exact: true }}
                  aria-current={active ? "page" : undefined}
                  onClick={close}
                  className={cn(row, active && "bg-foreground/[0.07]")}
                >
                  <HugeiconsIcon aria-hidden size={18} icon={icon} />
                  {label}
                  {total && <NavTotal kind={total} />}
                  {count !== undefined && count > 0 && (
                    <span className="ml-auto rounded-full bg-foreground/10 px-1.5 text-[11px] leading-5">
                      {count > 99 ? "99+" : <AnimatedCount value={count} />}
                    </span>
                  )}
                </Link>
              ))}
              {category.showSecretVaults && (
                <button
                  type="button"
                  className={row}
                  aria-current={vault ? "page" : undefined}
                  onClick={() => show("vaults")}
                >
                  <HugeiconsIcon aria-hidden icon={LockIcon} size={18} />
                  {t("secrets.vaults.label")}
                </button>
              )}
              {category.showMemoryFolders && (
                <button
                  type="button"
                  className={row}
                  aria-current={folder ? "page" : undefined}
                  onClick={() => show("folders")}
                >
                  <HugeiconsIcon aria-hidden icon={Folder01Icon} size={18} />
                  {t("memory.folders.label")}
                </button>
              )}
              {canConnect && (
                <button type="button" className={row} onClick={() => show("add")}>
                  <HugeiconsIcon aria-hidden icon={Add01Icon} size={18} />
                  {t("catalog.add")}
                </button>
              )}
              {category.showInstalled && me && (
                <button
                  type="button"
                  className={row}
                  disabled={refresh.isPending}
                  onClick={() => {
                    refresh.mutate();
                    close();
                  }}
                >
                  <HugeiconsIcon
                    aria-hidden
                    icon={RefreshIcon}
                    size={18}
                    className={refresh.isPending ? "motion-safe:animate-spin" : undefined}
                  />
                  {t("layout.nav.refresh")}
                </button>
              )}
              <div ref={attach} className="contents" />
            </>
          )}
        </nav>
      </Popover>
      {category.showSecretVaults && <VaultPicker vault={vault} open={current === "vaults"} close={close} />}
      {category.showMemoryFolders && <FolderPicker open={current === "folders"} close={close} />}
      {canConnect && current === "custom" && <AddSourceDialog open onOpenChange={close} />}
      {canConnect && current === "import" && <ImportDialog open onOpenChange={close} />}
    </>
  );
}

interface PickerControl {
  open: boolean;
  close: () => void;
}

interface PickerProps extends PickerControl {
  label: string;
  children: (close: () => void) => ReactNode;
}

function Picker({ label, open, close, children }: PickerProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title={label}
      side="bottom"
      contentClassName="h-auto max-h-[min(80dvh,36rem)] [&>div:last-child]:flex-auto"
    >
      <div className="mobile-menu flex min-h-0 flex-col overflow-y-auto overscroll-contain px-2 pb-3 [&>*]:shrink-0">
        {children(close)}
      </div>
    </Sheet>
  );
}

interface CreateActionProps {
  label: string;
  children: (open: boolean, setOpen: (next: boolean) => void) => ReactNode;
}

function CreateAction({ label, children }: CreateActionProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="ghost" className="justify-start" onClick={() => setOpen(true)}>
        <HugeiconsIcon icon={Add01Icon} aria-hidden />
        {label}
      </Button>
      {children(open, setOpen)}
    </>
  );
}

function VaultPicker({ vault, open, close }: PickerControl & { vault?: string }) {
  const t = useT();
  const session = useQuery(meQuery);
  const vaults = useQuery(secretVaultsQuery);
  const me = useVerifiedData(session);
  const verifiedVaults = useVerifiedData(vaults);
  const data = me && verifiedVaults;
  const canManage = me?.organization.permissions.includes("roles.manage") ?? false;

  return (
    <Picker label={t("secrets.vaults.label")} open={open} close={close}>
      {(close) => (
        <>
          {data && (
            <SecretVaultList
              scope="mobile"
              data={data}
              activeVault={vault}
              allowManagement={canManage}
              onNavigate={close}
            />
          )}
          {vaults.isPending && <Skeleton className="mx-2 my-1 h-9" />}
          {((!me && session.isError) || vaults.isError) && (
            <Button variant="ghost" onClick={() => (me ? vaults.refetch() : session.refetch())}>
              {t("common.actions.tryAgain")}
            </Button>
          )}
          {canManage && data && (
            <CreateAction label={t("secrets.vaults.create")}>
              {(open, setOpen) => <SecretVaultDialog open={open} onOpenChange={setOpen} />}
            </CreateAction>
          )}
        </>
      )}
    </Picker>
  );
}

function FolderPicker({ open, close }: PickerControl) {
  const t = useT();
  const session = useQuery(meQuery);
  const query = useQuery(memoryFoldersQuery);
  const me = useVerifiedData(session);
  const folders = useVerifiedData(query);
  const canManage = me?.organization.permissions.includes("folders.manage") ?? false;

  return (
    <Picker label={t("memory.folders.label")} open={open} close={close}>
      {(close) => (
        <>
          {query.isPending && <Skeleton className="mx-2 my-1 h-9" />}
          {((!me && session.isError) || query.isError) && (
            <Button variant="ghost" onClick={() => (me ? query.refetch() : session.refetch())}>
              {t("common.actions.tryAgain")}
            </Button>
          )}
          {me && folders && (
            <>
              <MemoryFolderList scope="mobile" folders={folders} canManage={canManage} onNavigate={close} />
              {!canManage && !folders.length && (
                <p className="px-3 py-2 text-sm text-muted-foreground">{t("memory.folders.noMatch")}</p>
              )}
              {canManage && (
                <CreateAction label={t("memory.folders.create")}>
                  {(open, setOpen) => <MemoryFolderDialog open={open} onOpenChange={setOpen} folders={folders} />}
                </CreateAction>
              )}
            </>
          )}
        </>
      )}
    </Picker>
  );
}
