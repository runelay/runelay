import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import { env } from "@/config/env";
import { connectOpenApi } from "@/modules/connectors/clients/openapi.client";
import type { OpenApiParameter } from "@/modules/connectors/types/connector.types";
import { decodePayload, queryString } from "@/modules/connectors/utils/openapi-encoding";
const original = env.RUNELAY_ALLOW_PRIVATE_URLS;
beforeAll(() => {
  env.RUNELAY_ALLOW_PRIVATE_URLS = true;
});
afterAll(() => {
  env.RUNELAY_ALLOW_PRIVATE_URLS = original;
});
const operation = async (op: unknown, swagger = false, slack = false) => {
  const r = await connectOpenApi(
    { organizationId: "sample", name: "files" },
    {
      kind: "openapi",
      spec: JSON.stringify({
        ...(swagger ? { swagger: "2.0" } : { openapi: "3.0.3" }),
        paths: { "/send": { post: op } },
      }),
      baseUrl: slack ? "https://slack.com/api" : "https://example.com",
      headers: { authorization: "Bearer example" },
      query: {},
    },
  );
  const tool = r.data?.tools[0];
  if (!tool) throw Error("missing tool");
  return tool;
};
const withFetch = async (respond: (req: Request) => Response | Promise<Response>, run: () => Promise<void>) => {
  const spy = spyOn(globalThis, "fetch").mockImplementation((async (url: URL, init: RequestInit) =>
    respond(new Request(url.toString(), init))) as unknown as typeof fetch);
  try {
    await run();
  } finally {
    spy.mockRestore();
  }
};
test("serializes lists with the API separators and escapes each item separately", () => {
  const list: OpenApiParameter = { name: "q", in: "query", type: "array", items: { type: "string" } };
  const args = { q: ["a,b", "c+d"] };
  const encoded = (overrides: Partial<OpenApiParameter>, swagger = false) =>
    queryString([{ ...list, ...overrides }], args, swagger);
  expect(encoded({})).toBe("q=a%2Cb&q=c%2Bd");
  expect(encoded({}, true)).toBe("q=a%2Cb,c%2Bd");
  expect(encoded({ collectionFormat: "multi" }, true)).toBe("q=a%2Cb&q=c%2Bd");
  expect(encoded({ collectionFormat: "pipes" }, true)).toBe("q=a%2Cb|c%2Bd");
  expect(encoded({ collectionFormat: "ssv" }, true)).toBe("q=a%2Cb%20c%2Bd");
  expect(encoded({ collectionFormat: "tsv" }, true)).toBe("q=a%2Cb%09c%2Bd");
  expect(encoded({ style: "pipeDelimited" })).toBe("q=a%2Cb|c%2Bd");
  expect(encoded({ style: "spaceDelimited", explode: false })).toBe("q=a%2Cb%20c%2Bd");
  expect(encoded({ explode: false })).toBe("q=a%2Cb,c%2Bd");
  expect(encoded({ content: { "application/json": {} } })).toBe("q=" + encodeURIComponent(JSON.stringify(args.q)));
});
test("uses formData and reports a rejected Slack message even at status 200", async () => {
  const tool = await operation(
    {
      consumes: ["application/x-www-form-urlencoded"],
      parameters: ["token", "channel", "text", "blocks", "empty"].map((name) => ({
        name,
        in: "formData",
        required: true,
        type: "string",
      })),
    },
    true,
    true,
  );
  expect(tool.inputSchema.required).toEqual(["channel", "text", "blocks", "empty"]);
  let form = "";
  await withFetch(
    async (req) => {
      form = await req.text();
      return Response.json({ ok: false, error: "not_in_channel" });
    },
    async () => {
      const result = await tool.call({
        channel: "C1",
        text: "a+b",
        blocks: [{ text: "ok" }],
        empty: null,
        token: "ignored",
      });
      expect(result.error).toMatchObject({ code: "TOOL_FAILED", message: "Slack: not_in_channel" });
      expect(Object.fromEntries(new URLSearchParams(form))).toEqual({
        channel: "C1",
        text: "a+b",
        blocks: '[{"text":"ok"}]',
      });
    },
  );
});
test("resolves an OpenAPI form and a required Swagger body independently of the parameter name", async () => {
  const a = await operation({
    requestBody: { required: true, content: { "application/x-www-form-urlencoded": { schema: { type: "object" } } } },
  });
  const b = await operation(
    { parameters: [{ name: "message", in: "body", schema: { type: "object" }, required: true }] },
    true,
  );
  expect(a.inputSchema.required).toEqual(["body"]);
  expect(b.inputSchema.required).toEqual(["body"]);
  await withFetch(
    async (req) => Response.json({ fields: [...new URLSearchParams(await req.text())] }),
    async () => {
      expect((await a.call({ body: { v: ["a", "b"], meta: { sender: "one" }, empty: null } })).data).toEqual({
        fields: [
          ["v", "a"],
          ["v", "b"],
          ["meta", '{"sender":"one"}'],
        ],
      });
    },
  );
});
test("uploads a binary part with the generated boundary and follows a redirect to a binary response", async () => {
  const tool = await operation({
    requestBody: {
      content: { "multipart/form-data": { schema: { properties: { file: { type: "string", format: "binary" } } } } },
    },
  });
  let sent = 0;
  await withFetch(
    async (req) => {
      sent++;
      if (req.method === "GET") {
        expect(req.headers.has("authorization")).toBeFalse();
        return new Response(new Uint8Array([0, 255, 5]), { headers: { "content-type": "image/png" } });
      }
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof Blob)) throw Error("file missing");
      expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([0, 255, 5]);
      expect(file.type).toBe("image/png");
      expect(form.get("title")).toBe("x");
      return Response.redirect("https://cdn.example.com/result", 303);
    },
    async () => {
      for (const file of [
        "bad%",
        "ZE==",
        "aA=",
        { base64: "AQ==", filename: "one\ntwo" },
        { base64: "AQ==", contentType: "invalid" },
      ]) {
        expect((await tool.call({ body: { file } })).error?.code).toBe("INVALID_INPUT");
      }
      expect(sent).toBe(0);
      expect(
        (
          await tool.call({
            body: { file: { base64: "AP8F", filename: "image.png", contentType: "image/png" }, title: "x" },
          })
        ).data,
      ).toEqual({ base64: "AP8F", contentType: "image/png" });
      expect(sent).toBe(2);
    },
  );
});
test("uses raw bytes on upload and keeps numeric text as text", async () => {
  const tool = await operation({
    requestBody: { content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } },
  });
  await withFetch(
    async (req) => Response.json([...new Uint8Array(await req.arrayBuffer())]),
    async () => {
      expect((await tool.call({ body: "/wA=" })).data).toEqual([255, 0]);
    },
  );
  expect(decodePayload(new TextEncoder().encode("1.50"), "text/plain; charset=utf-8")).toBe("1.50");
  expect(decodePayload(new TextEncoder().encode("1.50"), "application/json")).toBe(1.5);
});

test("preserves query syntax on the wire when one endpoint mixes collection styles", async () => {
  const tool = await operation({
    parameters: [
      { in: "query", name: "names", schema: { type: "array" }, explode: false },
      { in: "query", name: "codes", schema: { type: "array" } },
      { in: "query", name: "flag", schema: { type: "boolean" } },
    ],
  });
  await withFetch(
    async (req) => Response.json({ query: new URL(req.url).search }),
    async () => {
      expect((await tool.call({ names: ["one,two", "a+b"], codes: ["x y", "a&b"], flag: false })).data).toEqual({
        query: "?names=one%2Ctwo,a%2Bb&codes=x%20y&codes=a%26b&flag=false",
      });
    },
  );
});
test("respects non-exploded form lists and custom media", async () => {
  const form = await operation({
    requestBody: {
      content: {
        "application/x-www-form-urlencoded": {
          schema: { type: "object" },
          encoding: { a: { explode: false }, b: { style: "pipeDelimited" } },
        },
      },
    },
  });
  const raw = await operation({ requestBody: { content: { "application/x-sample": { schema: { type: "string" } } } } });
  await withFetch(
    async (req) => Response.json(await req.text()),
    async () => {
      expect((await form.call({ body: { a: ["one", "two"], b: [1, 2] } })).data).toBe("a=one%2Ctwo&b=1%7C2");
      expect((await raw.call({ body: { base64: "b2s=" } })).data).toBe("ok");
      expect((await raw.call({ body: "literal" })).data).toBe("literal");
    },
  );
});
test("Swagger file fields and repeated values stay in the multipart body", async () => {
  const tool = await operation(
    {
      consumes: ["multipart/form-data"],
      parameters: [
        { in: "formData", name: "image", type: "file", required: true },
        { in: "formData", name: "labels", type: "array", items: { type: "string" }, collectionFormat: "multi" },
      ],
    },
    true,
  );
  await withFetch(
    async (req) => {
      const form = await req.formData();
      const image = form.get("image");
      if (!(image instanceof Blob)) throw Error("missing image");
      return Response.json({ bytes: [...new Uint8Array(await image.arrayBuffer())], labels: form.getAll("labels") });
    },
    async () => {
      expect((await tool.call({ image: "AP8F", labels: ["one", "two"] })).data).toEqual({
        bytes: [0, 255, 5],
        labels: ["one", "two"],
      });
    },
  );
});
test("binary media without an explicit schema has a discoverable body", async () => {
  const tool = await operation({ requestBody: { required: true, content: { "application/pdf": {} } } });
  expect(tool.inputSchema.required).toEqual(["body"]);
  await withFetch(
    async (req) =>
      Response.json({ type: req.headers.get("content-type"), bytes: [...new Uint8Array(await req.arrayBuffer())] }),
    async () => {
      expect((await tool.call({ body: "AP8F" })).data).toEqual({ type: "application/pdf", bytes: [0, 255, 5] });
    },
  );
  expect(decodePayload(new Uint8Array([1, 2, 3]), null)).toEqual({
    base64: "AQID",
    contentType: "application/octet-stream",
  });
});
