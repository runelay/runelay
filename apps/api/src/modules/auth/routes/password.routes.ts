import { changePasswordSchema } from "@runelay/shared";
import { Hono } from "hono";
import { PASSWORD_KEYS_MESSAGE } from "@/modules/auth/constants/auth.constants";
import { refuseBearer, requireAccount } from "@/modules/auth/middlewares/authenticate";
import { changePassword } from "@/modules/auth/services/password.service";
import { requireUnlock } from "@/modules/protection/services/unlock.service";
import { requireExactOrigin } from "@/modules/secrets/middlewares/require-own-origin";
import { respond } from "@/shared/http";
import { limitLogin } from "@/shared/middlewares/login-lockout";
import { noStore } from "@/shared/middlewares/no-store";
import type { AccountEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const passwordRoutes = new Hono<AccountEnv>().post(
  "/",
  refuseBearer(PASSWORD_KEYS_MESSAGE),
  requireAccount,
  requireExactOrigin,
  noStore,
  validate("json", changePasswordSchema),
  async (c) => {
    const unlocked = requireUnlock(c.var);
    if (unlocked.error) return respond(c, unlocked);
    return limitLogin(c, c.var.user.email.toLowerCase(), async () => {
      const changed = await changePassword(c.var, c.req.valid("json"));
      const refused = changed.error?.code === "PASSWORD_INCORRECT";
      return { response: respond(c, changed), outcome: refused ? "refused" : changed.error ? "skipped" : "accepted" };
    });
  },
);
