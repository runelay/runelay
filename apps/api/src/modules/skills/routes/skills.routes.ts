import {
  bulkSkillFolderSchema,
  createSkillSchema,
  exportSkillsSchema,
  githubSkillSourceSchema,
  importSkillsSchema,
  installGithubSkillSchema,
  installGithubSkillsSchema,
  listSkillsSchema,
  updateSkillSchema,
  uploadSkillSchema,
} from "@runelay/shared";
import { Hono } from "hono";
import { z } from "zod";
import {
  allowSharing,
  importVisibility,
  newItemVisibility,
  reportPrivate,
} from "@/modules/agent-settings/services/agent-visibility.service";
import { requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { requirePermission } from "@/modules/organizations/middlewares/require-permission";
import { githubRateLimit } from "@/modules/skills/middlewares/github-rate-limit";
import {
  discoverGithubSkills,
  installGithubSkill,
  installGithubSkills,
} from "@/modules/skills/services/github-skill.service";
import {
  allowSkill,
  createSkill,
  deleteSkill,
  exportSkills,
  findSkill,
  findSkillFile,
  importSkills,
  installSkillDocument,
  listSkillPage,
  moveSkills,
  updateSkill,
} from "@/modules/skills/services/skill.service";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { allowVisibility } from "@/shared/utils/visibility";
import { validate } from "@/shared/validator";

const isAgent = ({ authMethod }: AppEnv["Variables"]) => authMethod !== "session";

const skillFileQuerySchema = z.object({ path: z.string().trim().min(1) });

export const skillsRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/", validate("query", listSkillsSchema), (c) =>
    respond(c, listSkillPage(c.var.organizationId, c.req.valid("query"), c.var.viewerId, isAgent(c.var))),
  )
  .post("/", requirePermission("skills.write"), validate("json", createSkillSchema), async (c) => {
    const input = c.req.valid("json");
    const allowed = await allowVisibility(input.visibility, c.var.viewerId);
    if (allowed.error) return respond(c, allowed);
    const visibility = newItemVisibility(c.var, input.visibility);
    if (visibility.error) return respond(c, visibility);
    const receivedFrom = c.var.authMethod === "session" ? input.receivedFrom : undefined;
    return respond(
      c,
      createSkill(c.var.organizationId, { ...input, visibility: visibility.data, receivedFrom }, c.var.viewerId),
      201,
    );
  })
  .post("/bulk/folder", requirePermission("skills.write"), validate("json", bulkSkillFolderSchema), (c) =>
    respond(c, moveSkills(c.var.organizationId, c.req.valid("json"), c.var.viewerId, c.var.authMethod)),
  )
  .post("/export", validate("json", exportSkillsSchema), (c) =>
    respond(c, exportSkills(c.var.organizationId, c.req.valid("json").slugs, c.var.viewerId, isAgent(c.var))),
  )
  .post("/import", requirePermission("skills.write"), validate("json", importSkillsSchema), (c) => {
    const checked = importVisibility(c.var, "skills", c.req.valid("json").skills);
    if (checked.error) return respond(c, checked);
    const { items, keptPrivate } = checked.data;
    return respond(
      c,
      reportPrivate(importSkills(c.var.organizationId, { skills: items }, c.var.viewerId, isAgent(c.var)), keptPrivate),
    );
  })
  .post("/upload", requirePermission("skills.write"), validate("json", uploadSkillSchema), (c) => {
    const { filename, content, folderId } = c.req.valid("json");
    const name = filename.slice(0, filename.lastIndexOf("."));
    const visibility = newItemVisibility(c.var, undefined);
    if (visibility.error) return respond(c, visibility);
    const document = { filename: name, content, visibility: visibility.data, folderId };
    return respond(c, installSkillDocument(c.var.organizationId, document, c.var.viewerId), 201);
  })
  .post("/upload/private", requirePermission("skills.write"), validate("json", uploadSkillSchema), async (c) => {
    const { organizationId, viewerId } = c.var;
    const allowed = await allowVisibility("private", viewerId);
    if (allowed.error) return respond(c, allowed);
    const { filename, content, folderId } = c.req.valid("json");
    const name = filename.slice(0, filename.lastIndexOf("."));
    return respond(
      c,
      installSkillDocument(organizationId, { filename: name, content, visibility: "private", folderId }, viewerId),
      201,
    );
  })
  .post(
    "/github/discover",
    requirePermission("skills.write"),
    githubRateLimit,
    validate("json", githubSkillSourceSchema),
    async (c) => respond(c, await discoverGithubSkills(c.req.valid("json").source)),
  )
  .post(
    "/github/install",
    requirePermission("skills.write"),
    githubRateLimit,
    validate("json", installGithubSkillSchema),
    async (c) => {
      const { source, skill, folderId } = c.req.valid("json");
      const visibility = newItemVisibility(c.var, undefined);
      if (visibility.error) return respond(c, visibility);
      const { organizationId, viewerId } = c.var;
      return respond(
        c,
        await installGithubSkill(organizationId, source, skill, visibility.data, viewerId, folderId),
        201,
      );
    },
  )
  .post(
    "/github/install-many",
    requirePermission("skills.write"),
    githubRateLimit,
    validate("json", installGithubSkillsSchema),
    async (c) => {
      const input = c.req.valid("json");
      const allowed = await allowVisibility(input.visibility, c.var.viewerId);
      if (allowed.error) return respond(c, allowed);
      const visibility = newItemVisibility(c.var, input.visibility);
      if (visibility.error) return respond(c, visibility);
      const installed = { ...input, visibility: visibility.data };
      return respond(c, await installGithubSkills(c.var.organizationId, installed, c.var.viewerId));
    },
  )
  .get("/:slug", (c) => {
    const slug = c.req.param("slug");
    const allowed = allowSkill(c.var, slug);
    return respond(c, allowed.error ? allowed : findSkill(c.var.organizationId, slug, c.var.viewerId));
  })
  .patch("/:slug", requirePermission("skills.write"), validate("json", updateSkillSchema), async (c) => {
    const input = c.req.valid("json");
    const allowed = await allowVisibility(input.visibility, c.var.viewerId);
    if (allowed.error) return respond(c, allowed);
    const sharing = allowSharing(c.var, "skills", [c.req.param("slug")], input.visibility);
    if (sharing.error) return respond(c, sharing);
    const enabled = allowSkill(c.var, c.req.param("slug"));
    if (enabled.error) return respond(c, enabled);
    return respond(
      c,
      updateSkill(c.var.organizationId, c.req.param("slug"), input, c.var.viewerId, undefined, c.var.authMethod),
    );
  })
  .delete("/:slug", requirePermission("skills.delete"), (c) =>
    respond(c, deleteSkill(c.var.organizationId, c.req.param("slug"), c.var.viewerId)),
  )
  .get("/:slug/files", validate("query", skillFileQuerySchema), (c) => {
    const slug = c.req.param("slug");
    const allowed = allowSkill(c.var, slug);
    if (allowed.error) return respond(c, allowed);
    return respond(c, findSkillFile(c.var.organizationId, slug, c.req.valid("query").path, c.var.viewerId));
  });
