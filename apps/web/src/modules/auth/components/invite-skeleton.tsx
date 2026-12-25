import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { LoginFormSkeleton } from "./login-form-skeleton";

export function InviteSkeleton() {
  return (
    <SkeletonScreen className="flex min-h-dvh items-center justify-center px-4 py-10">
      <LoginFormSkeleton tile="always" />
    </SkeletonScreen>
  );
}
