import type { SourceView } from "@runelay/shared";
import { useCan } from "@/modules/teams/hooks/use-can";

export const useCanDeleteSource = (source?: Pick<SourceView, "visibility">) =>
  useCan("connections.delete") || source?.visibility === "private";
