import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";

export function ReviewsLink() {
  const t = useT();
  return (
    <Link
      to="/reviews"
      className="inline-flex min-h-11 w-fit items-center rounded-sm font-medium text-foreground outline-none transition-colors duration-200 hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
    >
      {t("knowledge.openReviews")}
    </Link>
  );
}
