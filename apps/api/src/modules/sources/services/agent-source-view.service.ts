import { ok, type Result, type SourceView } from "@runelay/shared";
import { listDisabledSlugs } from "@/modules/skills/repositories/skill.repository";
import { listSourceViews } from "@/modules/sources/repositories/source.repository";
import { redactView } from "@/modules/sources/utils/redact-config";

export const showSourcesToAgent = (organizationId: string, views: SourceView[]): Result<SourceView[]> => {
  const disabled = listDisabledSlugs(organizationId);
  if (disabled.error) return disabled;
  return ok(
    views.map((view) => ({
      ...redactView(view),
      context: { ...view.context, skills: view.context.skills.filter((slug) => !disabled.data.has(slug)) },
    })),
  );
};

export const listAgentSources = (organizationId: string, viewerId: string | null): Result<SourceView[]> => {
  const views = listSourceViews(organizationId, undefined, viewerId);
  return views.error ? views : showSourcesToAgent(organizationId, views.data);
};
