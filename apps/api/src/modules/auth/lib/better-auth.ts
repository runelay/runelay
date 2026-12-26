import { apiKey } from "@better-auth/api-key";
import { INVITE_TOKEN_HEADER, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, updateProfileSchema } from "@runelay/shared";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { organization } from "better-auth/plugins/organization";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import {
  API_KEY_PREFIX,
  AUTH_BASE_PATH,
  CLOUD_COOKIE_OPTIONS,
  CREDENTIAL_PROVIDER,
  NO_PROVIDER_TOKENS,
  PROFILE_INVALID_MESSAGE,
  SETUP_TOKEN_REQUIRED_CODE,
  SETUP_TOKEN_REQUIRED_MESSAGE,
  SIGNUP_CLOSED_MESSAGE,
} from "@/modules/auth/constants/auth.constants";
import { accessControl, organizationRoles } from "@/modules/auth/lib/access-control";
import { isSetupToken, SETUP_TOKEN_HEADER } from "@/modules/auth/lib/setup-token";
import {
  ensurePersonalOrganization,
  findLandingOrganization,
  instanceAdminBelongsTo,
} from "@/modules/auth/repositories/membership.repository";
import { countUsers, isEmailVerified } from "@/modules/auth/repositories/user.repository";
import { MEMBER_INVITE_FORBIDDEN_MESSAGE } from "@/modules/organizations/constants/role.constants";
import { findInviteByHash } from "@/modules/organizations/repositories/invitation.repository";
import { assignableRole } from "@/modules/organizations/services/role.service";
import { hasProtection, wipeProtection } from "@/modules/protection/repositories/protection.repository";
import { hashToken } from "@/shared/crypto";
import { publicError } from "@/shared/http";
import { describeError } from "@/shared/utils/safe-error";

const AUTH_LOG_TEXT = /^[^:"'`\n]*/;

const hasValidInvite = (headers: Headers | undefined, email: string) => {
  const token = headers?.get(INVITE_TOKEN_HEADER);
  const invite = token ? findInviteByHash(hashToken(token)).data : null;
  if (!invite?.active || invite.email !== email.toLowerCase()) return false;
  const { organizationId, createdBy, role } = invite;
  if (!instanceAdminBelongsTo(organizationId)) return false;
  return !assignableRole(organizationId, createdBy, role, "members.invite", MEMBER_INVITE_FORBIDDEN_MESSAGE).error;
};

const logAuth = (level: string, message: unknown, ...details: unknown[]) => {
  const text = typeof message === "string" ? (AUTH_LOG_TEXT.exec(message)?.[0] ?? "").trim() : "";
  const errors = [message, ...details].filter((detail) => detail instanceof Error).map(describeError);
  console[level === "error" ? "error" : "warn"]([`[auth] ${text}`, ...errors].join("\n"));
};

export const createAuth = () =>
  betterAuth({
    appName: "runelay",
    baseURL: env.PUBLIC_URL,
    basePath: AUTH_BASE_PATH,
    secret: env.RUNELAY_SECRET,
    database: db,
    trustedOrigins: [env.PUBLIC_URL],
    logger: { log: logAuth },
    onAPIError: { throw: true },
    rateLimit: { enabled: false },
    advanced: env.RUNELAY_CLOUD_MODE ? CLOUD_COOKIE_OPTIONS : {},
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
    },
    socialProviders: {
      ...(env.GITHUB_CLIENT_ID &&
        env.GITHUB_CLIENT_SECRET && {
          github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET },
        }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, context) => {
            if (countUsers() === 0) {
              if (isSetupToken(context?.headers?.get(SETUP_TOKEN_HEADER))) return { data: user };
              throw new APIError("FORBIDDEN", {
                code: SETUP_TOKEN_REQUIRED_CODE,
                message: SETUP_TOKEN_REQUIRED_MESSAGE,
              });
            }
            if (env.ALLOW_SIGNUP || hasValidInvite(context?.headers, user.email)) return { data: user };
            throw new APIError("FORBIDDEN", { message: SIGNUP_CLOSED_MESSAGE });
          },
          after: async (user) => {
            const created = ensurePersonalOrganization(user.id);
            if (created.error)
              throw new APIError("INTERNAL_SERVER_ERROR", { message: publicError(created.error).message });
          },
        },
        update: {
          before: async (user) => {
            const profile = updateProfileSchema.safeParse(user);
            if (!profile.success) throw new APIError("BAD_REQUEST", { message: PROFILE_INVALID_MESSAGE });
            return { data: profile.data.name === undefined ? user : { ...user, name: profile.data.name } };
          },
        },
        delete: { after: async ({ id }) => wipeProtection(id) },
      },
      account: {
        create: {
          before: async ({ providerId, userId }) => {
            const refused = providerId !== CREDENTIAL_PROVIDER && !isEmailVerified(userId) && hasProtection(userId);
            return refused ? false : { data: NO_PROVIDER_TOKENS };
          },
        },
        update: { before: async () => ({ data: NO_PROVIDER_TOKENS }) },
      },
      session: {
        create: {
          before: async (session) => {
            if ("activeOrganizationId" in session && session.activeOrganizationId) return { data: session };
            const organizationId = findLandingOrganization(session.userId);
            if (organizationId.error)
              throw new APIError("INTERNAL_SERVER_ERROR", { message: publicError(organizationId.error).message });
            return { data: { ...session, activeOrganizationId: organizationId.data } };
          },
        },
      },
    },
    plugins: [
      organization({ ac: accessControl, roles: organizationRoles }),
      apiKey({
        defaultPrefix: API_KEY_PREFIX,
        references: "organization",
        maximumNameLength: 64,
        rateLimit: { enabled: false },
      }),
    ],
  });

export const auth = createAuth();
