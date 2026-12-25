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
    <SkeletonScreen className="mx-auto flex w-full max-w-[44rem] flex-col gap-7">
      <PageHeader title={title} description={description} />
      {children}
    </SkeletonScreen>
  );
}
