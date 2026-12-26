import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createMiddleware } from "hono/factory";
import { secureHeaders } from "hono/secure-headers";
import { env } from "@/config/env";
import { HSTS_VALUE, INLINE_SCRIPT, SHARE_PAGE_PREFIX } from "@/shared/constants/edge.constants";

export const inlineScriptHashes = (html: string) =>
  [...html.matchAll(INLINE_SCRIPT)]
    .map((match) => match[1] ?? "")
    .filter((script) => script.trim())
    .map((script) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`);

const indexHtml = join(env.WEB_DIST, "index.html");

const scriptHashes = existsSync(indexHtml) ? inlineScriptHashes(readFileSync(indexHtml, "utf8")) : [];

type ContentPolicy = NonNullable<Parameters<typeof secureHeaders>[0]>["contentSecurityPolicy"];

const SHARE_CONTENT_POLICY: ContentPolicy = {
  defaultSrc: ["'none'"],
  scriptSrc: ["'self'", ...scriptHashes],
  styleSrc: ["'self'", "'unsafe-inline'"],
  fontSrc: ["'self'", "data:"],
  imgSrc: ["'self'", "data:"],
  connectSrc: ["'self'"],
  baseUri: ["'none'"],
  formAction: ["'none'"],
  frameAncestors: ["'none'"],
};

export const createSecurityHeaders = (contentSecurityPolicy?: ContentPolicy) =>
  secureHeaders({
    contentSecurityPolicy: contentSecurityPolicy ?? {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", ...scriptHashes],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'"],
      workerSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
    permissionsPolicy: {
      camera: [],
      microphone: [],
      geolocation: [],
      payment: [],
      usb: [],
      serial: [],
      bluetooth: [],
      hid: [],
      displayCapture: [],
      midi: [],
    },
    strictTransportSecurity: env.PUBLIC_URL.startsWith("https://") ? HSTS_VALUE : false,
    referrerPolicy: "no-referrer",
    xContentTypeOptions: "nosniff",
    xFrameOptions: "DENY",
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: "same-origin",
  });

const panelHeaders = createSecurityHeaders();

const shareHeaders = createSecurityHeaders(SHARE_CONTENT_POLICY);

export const securityHeaders = createMiddleware((c, next) =>
  c.req.path.startsWith(SHARE_PAGE_PREFIX) ? shareHeaders(c, next) : panelHeaders(c, next),
);

export const sharePage = createMiddleware(async (c, next) => {
  await next();
  c.header("X-Robots-Tag", "noindex, nofollow, noarchive");
});
