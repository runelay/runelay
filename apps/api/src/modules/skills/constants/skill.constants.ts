import { visibilityColumn } from "@/shared/utils/visibility";

export const SKILL_LIST_COLUMNS = `s.slug, s.name, s.description, s.enabled, s.folder_id AS folderId, s.updated_at AS updatedAt,
  ${visibilityColumn("s")},
  (SELECT COUNT(*) FROM skill_files f WHERE f.organization_id = s.organization_id AND f.skill_slug = s.slug) AS fileCount`;

export const GITHUB_RATE_LIMIT_PER_ORG = 10;

export const GITHUB_RATE_WINDOW_MS = 60_000;

export const SKILL_SHARE_FOLDER_MESSAGE =
  "A pasta desta habilidade não foi encontrada. Escolha outra pasta antes de compartilhar.";

export const SKILL_MOVE_HIDES_MESSAGE =
  "Esta mudança de pasta tira a habilidade de parte do time: só quem pode apagar habilidades faz isso.";

export const SKILL_MOVE_OPENS_MESSAGE =
  "Esta mudança de pasta mostra a habilidade a mais cargos: só quem gerencia cargos, pelo painel, faz isso.";
