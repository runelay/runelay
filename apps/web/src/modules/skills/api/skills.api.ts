import type {
  BulkSkillFolderInput,
  BulkUpdateView,
  CreateSkillInput,
  GithubSkillCandidate,
  Page,
  SkillExportView,
  SkillFileView,
  SkillInstallView,
  SkillListItemView,
  SkillView,
  UpdateSkillInput,
  UploadSkillInput,
  Visibility,
} from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

const PAGE_SIZE = 30;

export const skillsQuery = (query: string, visibility?: Visibility, folder?: string) =>
  infiniteQueryOptions({
    queryKey: ["skills", "list", { query, visibility, folder }],
    queryFn: ({ pageParam }) =>
      api.get<Page<SkillListItemView>>(
        `/skills?${new URLSearchParams({
          ...(query ? { query } : {}),
          ...(visibility ? { visibility } : {}),
          ...(folder ? { folder } : {}),
          cursor: String(pageParam),
          limit: String(PAGE_SIZE),
        })}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });

export const skillQuery = (slug: string) =>
  queryOptions({
    queryKey: ["skills", "detail", slug],
    queryFn: () => api.get<SkillView>(`/skills/${encodeURIComponent(slug)}`),
  });

export const skillFileQuery = (slug: string, path: string) =>
  queryOptions({
    queryKey: ["skills", "file", slug, path],
    queryFn: () => api.get<SkillFileView>(`/skills/${encodeURIComponent(slug)}/files?${new URLSearchParams({ path })}`),
  });

export const exportSkill = async (slug: string) => {
  const [skill] = await api.post<SkillExportView[]>("/skills/export", { slugs: [slug] });
  return skill;
};

export const createSkill = (input: CreateSkillInput) => api.post<SkillView>("/skills", input);

export const updateSkill = (slug: string, input: UpdateSkillInput) =>
  api.patch<SkillView>(`/skills/${encodeURIComponent(slug)}`, input);

export const moveSkillsToFolder = (input: BulkSkillFolderInput) =>
  api.post<BulkUpdateView>("/skills/bulk/folder", input);

export const discoverGithubSkills = (source: string) =>
  api.post<GithubSkillCandidate[]>("/skills/github/discover", { source });

interface InstallGithubSkillsInput {
  source: string;
  skills: string[];
  visibility: Visibility;
  folderId: string | null;
}

export const installGithubSkills = (input: InstallGithubSkillsInput) =>
  api.post<SkillInstallView>("/skills/github/install-many", input);

export const uploadSkill = (input: UploadSkillInput, visibility: Visibility) =>
  api.post<SkillView>(visibility === "private" ? "/skills/upload/private" : "/skills/upload", input);
