import { type MemberView, type MeView, OWNER_ROLE } from "@runelay/shared";

export const memberAccess = ({ userId, role }: MemberView, me: MeView, canManage: boolean) => {
  const self = userId === me.user.id;
  const owner = role === OWNER_ROLE;
  return { self, manageable: canManage && !owner && !self, canLeave: self && !owner };
};
