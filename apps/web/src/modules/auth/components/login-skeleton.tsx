import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { LoginFormSkeleton } from "./login-form-skeleton";

export function LoginSkeleton() {
  return (
    <SkeletonScreen className="grid min-h-dvh md:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10">
        <LoginFormSkeleton tile="mobile" />
      </div>
      <div aria-hidden className="m-3 hidden rounded-3xl bg-panel md:block" />
    </SkeletonScreen>
  );
}
