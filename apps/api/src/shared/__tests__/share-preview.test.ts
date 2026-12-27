import { afterEach, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { Hono } from "hono";
import { env } from "@/config/env";
import { inlineScriptHashes } from "@/shared/middlewares/security-headers";
import { sharePreview } from "@/shared/middlewares/share-preview";
import { call } from "../../../test/helpers";

const original = { ...env };

afterEach(() => {
  Object.assign(env, original);
});

const TITLE = "Compartilharam um item com você no runelay";
const DESCRIPTION = "Abra o link para ver o conteúdo. Só quem tem o link pode acessar.";

const PANEL_HTML = await Bun.file(join(import.meta.dir, "../../../../web/index.html")).text();

const preview = (html: string) =>
  new Hono()
    .use(sharePreview)
    .get("*", (c) => c.html(html))
    .request("/s/one");

describe("share page preview", () => {
  test("carries a fixed card with absolute urls", async () => {
    env.PUBLIC_URL = "https://runelay.example.com";
    const response = await call("/s/one");
    expect(response.status).toBe(200);
    const html = await response.text();
    for (const tag of [
      `<title>${TITLE}</title>`,
      `<meta name="description" content="${DESCRIPTION}" />`,
      `<meta property="og:title" content="${TITLE}" />`,
      `<meta property="og:description" content="${DESCRIPTION}" />`,
      '<meta property="og:image" content="https://runelay.example.com/logos/share-v1.png" />',
      '<meta property="og:image:width" content="600" />',
      '<meta name="twitter:card" content="summary" />',
      '<meta name="twitter:image" content="https://runelay.example.com/logos/share-v1.png" />',
      '<link rel="icon" type="image/png" href="https://runelay.example.com/logos/share-v1.png" />',
      '<link rel="apple-touch-icon" href="https://runelay.example.com/logos/share-v1.png" />',
    ])
      expect(html).toContain(tag);
    expect(html).not.toContain("<title>runelay</title>");
  });

  test("says the same for every id, query and host", async () => {
    const pages = await Promise.all(
      ["/s/one", "/s/two?title=stolen", "/s/%3Cscript%3E"].map(async (path) =>
        (await call(path, { headers: { host: "evil.example", "x-forwarded-host": "evil.example" } })).text(),
      ),
    );
    expect(new Set(pages).size).toBe(1);
    expect(pages[0]).not.toContain("evil.example");
    expect(pages[0]).not.toContain("stolen");
  });

  test("keeps the headers of the share page", async () => {
    for (const method of ["GET", "HEAD"]) {
      const { status, headers } = await call("/s/one", { method });
      expect(status).toBe(200);
      expect(headers.get("content-type")).toStartWith("text/html");
      expect(headers.get("content-length")).toBeNull();
      expect(headers.get("cache-control")).toBe("no-store");
      expect(headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
      expect(headers.get("referrer-policy")).toBe("no-referrer");
      expect(headers.get("content-security-policy")).toContain("default-src 'none'");
    }
  });

  test("leaves the other pages and the not found answer alone", async () => {
    for (const path of ["/", "/some/page", "/index.html"]) {
      const html = await (await call(path)).text();
      expect(html).toContain("<title>runelay</title>");
      expect(html).not.toContain("og:title");
    }
    const refused = await call("/s/one", { method: "POST" });
    expect(refused.status).toBe(404);
    expect(refused.headers.get("content-type")).toContain("application/json");
  });

  test("escapes the public url", async () => {
    env.PUBLIC_URL = 'https://runelay.example.com/"><script>alert(1)</script>';
    const html = await (await preview("<title>runelay</title>")).text();
    expect(html).not.toContain("<script>");
    expect(html).toContain("&quot;&gt;&lt;script&gt;");
  });

  test("replaces the icons of the panel and keeps its scripts", async () => {
    const html = await (await preview(PANEL_HTML)).text();
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/rel="icon"/g)).toHaveLength(1);
    expect(html.match(/rel="apple-touch-icon"/g)).toHaveLength(1);
    expect(html).not.toContain("favicon.svg");
    expect(html).not.toContain("apple-touch-icon.png");
    expect(inlineScriptHashes(html)).toEqual(inlineScriptHashes(PANEL_HTML));
    expect(inlineScriptHashes(html)).toHaveLength(1);
    expect(html).toContain('src="/src/main.tsx"');
  });
});
