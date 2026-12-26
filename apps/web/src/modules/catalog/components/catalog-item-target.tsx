import type { CatalogConnectorView } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

interface CatalogItemTargetProps {
  connector: CatalogConnectorView;
  label: string;
  onView: () => void;
  className?: string;
}

export function CatalogItemTarget({ connector, label, onView, className }: CatalogItemTargetProps) {
  const classes = cn(
    "absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/30",
    className,
  );

  if (connector.installed)
    return (
      <Link
        to="/connectors/$name"
        params={{ name: connector.sourceName ?? connector.id }}
        aria-label={label}
        className={classes}
      />
    );

  return <button type="button" aria-label={label} aria-haspopup="dialog" onClick={onView} className={classes} />;
}
