import {
  createMemoryFolderSchema,
  createRestrictedMemoryFolderSchema,
  listMemoryFoldersSchema,
  updateMemoryFolderAccessSchema,
  updateMemoryFolderSchema,
} from "@runelay/shared";
import { Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { readFolderImage, withStoredImage } from "@/modules/memory-folders/services/folder-image.service";
import {
  createMemoryFolder,
  createRestrictedMemoryFolder,
  deleteMemoryFolder,
  searchMemoryFolders,
  updateMemoryFolder,
  updateMemoryFolderAccess,
} from "@/modules/memory-folders/services/memory-folder.service";
import { requirePermission } from "@/modules/organizations/middlewares/require-permission";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const memoryFoldersRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/", validate("query", listMemoryFoldersSchema), (c) =>
    respond(c, searchMemoryFolders(c.var.organizationId, c.var.viewerId, c.req.valid("query").query)),
  )
  .get("/:id/image", (c) => {
    const image = readFolderImage(c.var.organizationId, c.req.param("id"), c.var.viewerId);
    if (image.error) return respond(c, image);
    c.header("content-type", image.data.type);
    c.header("cache-control", "private, max-age=31536000, immutable");
    return c.body(new Uint8Array(image.data.bytes));
  })
  .post("/", requirePermission("folders.manage"), validate("json", createMemoryFolderSchema), async (c) =>
    respond(
      c,
      await withStoredImage(c.req.valid("json"), (input) =>
        createMemoryFolder(c.var.organizationId, input, c.var.viewerId),
      ),
      201,
    ),
  )
  .post(
    "/restricted",
    refuseApiKeys(),
    requirePermission("folders.manage"),
    requirePermission("roles.manage"),
    validate("json", createRestrictedMemoryFolderSchema),
    async (c) =>
      respond(
        c,
        await withStoredImage(c.req.valid("json"), (input) =>
          createRestrictedMemoryFolder(c.var.organizationId, c.var.viewerId, input),
        ),
        201,
      ),
  )
  .patch("/:id", requirePermission("folders.manage"), validate("json", updateMemoryFolderSchema), async (c) =>
    respond(
      c,
      await withStoredImage(c.req.valid("json"), (input) =>
        updateMemoryFolder(c.var.organizationId, c.req.param("id"), input, c.var.viewerId, c.var.authMethod),
      ),
    ),
  )
  .patch(
    "/:id/access",
    refuseApiKeys(),
    requirePermission("roles.manage"),
    validate("json", updateMemoryFolderAccessSchema),
    (c) =>
      respond(
        c,
        updateMemoryFolderAccess(c.var.organizationId, c.var.viewerId, c.req.param("id"), c.req.valid("json")),
      ),
  )
  .delete("/:id", requirePermission("folders.manage"), (c) =>
    respond(c, deleteMemoryFolder(c.var.organizationId, c.req.param("id"), c.var.viewerId, c.var.authMethod)),
  );
