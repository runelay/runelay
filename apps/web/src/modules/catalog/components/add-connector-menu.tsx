import { Add01Icon, ArrowDown01Icon, FileImportIcon, PlugSocketIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { PageActions } from "@/components/ui/display/page-header";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { AddSourceDialog } from "@/modules/sources/components/add-source-dialog";
import { ImportDialog } from "@/modules/sources/components/import-dialog";
import { RefreshSourcesButton } from "./refresh-sources-button";

export function CatalogActions() {
  return (
    <PageActions className="flex items-center gap-2">
      <RefreshSourcesButton />
      <AddConnectorMenu />
    </PageActions>
  );
}

function AddConnectorMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);

  return (
    <div data-mobile-create>
      <DropdownMenu
        open={open}
        onOpenChange={setOpen}
        className="w-60"
        trigger={
          <Button size="sm">
            <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
            {t("catalog.add")}
            <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={1.8} className="-mr-1 opacity-70" />
          </Button>
        }
      >
        <DropdownMenuItem icon={PlugSocketIcon} onSelect={() => setAdding(true)}>
          {t("catalog.customConnection")}
        </DropdownMenuItem>
        <DropdownMenuItem icon={FileImportIcon} onSelect={() => setImporting(true)}>
          {t("catalog.importFromClient")}
        </DropdownMenuItem>
      </DropdownMenu>
      <AddSourceDialog open={adding} onOpenChange={setAdding} />
      <ImportDialog open={importing} onOpenChange={setImporting} />
    </div>
  );
}
