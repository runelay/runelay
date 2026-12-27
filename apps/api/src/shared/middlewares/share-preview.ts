import { createMiddleware } from "hono/factory";
import { html } from "hono/html";
import { env } from "@/config/env";
import { SHARE_PREVIEW } from "@/shared/constants/share-page.constants";

const previewTags = () => {
  const { title, description, imagePath, imageSize } = SHARE_PREVIEW;
  const image = `${env.PUBLIC_URL}${imagePath}`;
  return html`<title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="runelay" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="${imageSize}" />
    <meta property="og:image:height" content="${imageSize}" />
    <meta property="og:image:alt" content="runelay" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <link rel="icon" type="image/png" href="${image}" />
    <link rel="apple-touch-icon" href="${image}" />`;
};

export const sharePreview = createMiddleware(async (c, next) => {
  await next();
  if (!c.res.ok || !c.res.headers.get("content-type")?.startsWith("text/html")) return;
  const tags = String(await previewTags());
  const page = new HTMLRewriter()
    .on('link[rel="icon"], link[rel="apple-touch-icon"]', { element: (link) => void link.remove() })
    .on("title", { element: (title) => void title.replace(tags, { html: true }) })
    .transform(await c.res.text());
  c.header("Content-Length", undefined);
  c.res = new Response(page, c.res);
});
