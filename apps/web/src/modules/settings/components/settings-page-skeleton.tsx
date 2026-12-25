import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/display/page-header";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";

interface SettingsPageSkeletonProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function SettingsPageSkeleton({ title, description, children }: SettingsPageSkeletonProps) {
  return (
    <SkeletonScreen className="flex max-w-2xl flex-col gap-5">
      <PageHeader title={title} description={description} />
      {children}
    </SkeletonScreen>
  );
}
