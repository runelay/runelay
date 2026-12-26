import type { ActivityMemberView } from "@runelay/shared";
import type { AuthorRow, AuthorScope } from "@/modules/activity/types/activity.types";

const memberViewOf = (
  { authors, unattributed, authorId, authorName, authorEmail, authorImage }: AuthorRow,
  { viewerId, seesEveryone }: AuthorScope,
): ActivityMemberView | null => {
  if (!authors || !authorId) return null;
  if (!seesEveryone && !viewerId) return { kind: "restricted" };
  if (authors > 1 || unattributed) return { kind: "multiple", count: authors, unattributed: unattributed === 1 };
  if (!seesEveryone && authorId !== viewerId) return { kind: "restricted" };
  if (authorName === null || authorEmail === null) return { kind: "removed" };
  return { kind: "member", userId: authorId, name: authorName, email: authorEmail, image: authorImage };
};

export const withMember = <Row extends AuthorRow>(
  { authors, unattributed, authorId, authorName, authorEmail, authorImage, ...row }: Row,
  scope: AuthorScope,
) => ({
  ...row,
  member: memberViewOf({ authors, unattributed, authorId, authorName, authorEmail, authorImage }, scope),
});
