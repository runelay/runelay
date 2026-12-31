import type { ComponentProps } from "react";
import { useMobileAction } from "@/components/layout/mobile-create-button";
import { HideNamesToggle } from "@/components/ui/action/hide-names-toggle";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";

export function MemorySearch({ className, placeholder, ...props }: ComponentProps<typeof SearchField>) {
  const { mobile } = useMobileAction();
  const t = useT();
  if (!mobile) return <SearchField {...props} className={className} placeholder={placeholder} />;
  return (
    <div data-memory-search className="relative min-w-0 flex-1">
      <SearchField
        {...props}
        label={placeholder}
        placeholder={t("layout.shell.search")}
        clearLabel={t("memory.page.clearSearch")}
        className="[&_input]:pr-11"
      />
      <div className="absolute top-1/2 right-0 -translate-y-1/2">
        <HideNamesToggle />
      </div>
    </div>
  );
}
