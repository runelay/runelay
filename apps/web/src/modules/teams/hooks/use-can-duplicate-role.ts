import type { RoleView } from "@runelay/shared";
import { usePermissions } from "./use-can";

export const useCanDuplicateRole = ({ permissions }: RoleView) => {
  const mine = usePermissions();
  return mine.includes("roles.manage") && permissions.every((permission) => mine.includes(permission));
};
