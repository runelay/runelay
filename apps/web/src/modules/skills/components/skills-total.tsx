import type { Visibility } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { TitleCount } from "@/components/ui/display/title-count";
import { useT } from "@/lib/i18n";
import { skillsQuery } from "@/modules/skills/api/skills.api";

interface SkillsTotalProps {
  query: string;
  visibility?: Visibility;
  folder?: string;
}

export function SkillsTotal({ query, visibility, folder }: SkillsTotalProps) {
  const t = useT();
  const { data } = useInfiniteQuery({ ...skillsQuery(query, visibility, folder), placeholderData: keepPreviousData });
  const total = data?.pages[0]?.total;
  return <TitleCount value={total} label={t.plural("skills.page.total", total ?? 0)} />;
}
