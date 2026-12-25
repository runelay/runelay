import { createFileRoute } from "@tanstack/react-router";
import { SharePage } from "@/modules/shares/components/share-page";
import { SharePageSkeleton } from "@/modules/shares/components/share-page-skeleton";

export const Route = createFileRoute("/s/$id")({
  pendingComponent: SharePageSkeleton,
  component: SharePage,
});
