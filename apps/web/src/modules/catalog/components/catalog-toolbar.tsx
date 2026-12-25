import type { CatalogCategoryView } from "@runelay/shared";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { SearchField } from "@/components/ui/form/search-field";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { FilterMenu } from "@/modules/activity/components/filter-menu";
import type { CatalogFilter } from "@/modules/catalog/api/catalog.api";
import { CATEGORY_LABEL } from "@/modules/catalog/constants/catalog.constants";

interface CatalogToolbarProps {
  filter: CatalogFilter;
  categories?: CatalogCategoryView[];
  onChange: (next: CatalogFilter) => void;
}

export function CatalogToolbar({ filter, categories: loaded, onChange }: CatalogToolbarProps) {
  const t = useT();
  const { query = "", category, section } = filter;
  const categories = loaded ?? [];
  const labelOf = (id: string) => {
    const label = CATEGORY_LABEL[id];
    return label ? t(label) : id;
  };
  const known = categories.some(({ id }) => id === category);
  const options = [...categories, ...(category && !known ? [{ id: category, total: 0 }] : [])]
    .sort((left, right) => labelOf(left.id).localeCompare(labelOf(right.id)))
    .map(({ id, total }) => ({ value: id, label: labelOf(id), count: formatNumber(total) }));
  const canFilter = !section && (categories.length > 1 || category !== undefined);
  const pending = !loaded && !section && !category;

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <SearchField
        value={query}
        placeholder={t("catalog.search")}
        onSearch={(value) => onChange({ query: value || undefined })}
        className="sm:flex-1"
      />
      {canFilter && (
        <div className="flex">
          <FilterMenu
            label={t("catalog.category")}
            allLabel={t("catalog.allCategories")}
            value={category}
            options={options}
            onChange={(value) => onChange({ category: value })}
          />
        </div>
      )}
      {pending && <ButtonBone label={t("catalog.allCategories")} className="h-11 sm:h-9" />}
    </div>
  );
}
