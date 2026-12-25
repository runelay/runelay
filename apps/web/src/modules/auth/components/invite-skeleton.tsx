import { useSearch } from "@tanstack/react-router";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { LoginFormSkeleton } from "./login-form-skeleton";

const LINES = ["w-80", "-mt-1 w-14", "w-60", "w-52"];

export function InviteSkeleton() {
  const signup = useSearch({ strict: false }).mode !== "signin";

  return (
    <SkeletonScreen className="flex min-h-dvh items-center justify-center px-4 py-10">
      <LoginFormSkeleton tile="always" signup={signup} lines={LINES} />
    </SkeletonScreen>
  );
}
