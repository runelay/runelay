import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MatchText } from "./match-text";

test("renders all marked words without interpreting stored HTML or Markdown", () => {
  const text = "**Texto** \u001fEquipe\u001f de \u001fVitória\u001f <img src=x>";
  const html = renderToStaticMarkup(createElement(MatchText, { text }));
  expect(html.match(/<mark /g)).toHaveLength(2);
  expect(html).toContain(">Equipe</mark> de ");
  expect(html).toContain(">Vitória</mark>");
  expect(html).toContain("**Texto**");
  expect(html).not.toContain("<img");
  expect(html).not.toContain("\u001f");
});
