import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { NATIVE_TEXT } from "../native-text.js";

const source = readFileSync(new URL("../approval/approval.js", import.meta.url), "utf8");

class FakeElement {
  constructor() {
    Object.assign(this, { disabled: true, hidden: true, textContent: "", children: [], listeners: {}, classList: { toggle() {} } });
  }
  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }
  append(...children) {
    this.children.push(...children);
  }
  replaceChildren(...children) {
    this.children = children;
  }
  setAttribute() {}
  toggleAttribute(name, on) {
    this[name] = on;
  }
  focus() {}
}

const payload = (id, method = "touchId", agent = "Claude Code") => ({
  id,
  locale: "en",
  material: "native",
  method,
  title: "title",
  agent,
  sentence: [{ text: "Allow " }, { name: agent }],
  secret: "<b>key</b>",
  detail: "detail",
  labels: {
    deny: "Deny",
    openPanel: "Open",
    authorize: Object.fromEntries(["button", "touchView", "touchId", "password", "device", "retry", "panel"].map((key) => [key, [{ text: key }]])),
    waiting: [{ text: "waiting" }],
    authorized: [{ text: "authorized" }],
  },
  rows: [{ label: "Vault", value: "<b>Personal</b>" }],
  hints: { panel: "use the panel" },
  errors: { cancelled: "cancelled", unavailable: "unavailable", signedOut: "signedOut", failed: "failed", fingersChanged: "fingersChanged", refused: "refused" },
});

const openPage = (...statuses) => {
  const elements = {};
  const byId = (id) => {
    elements[id] ??= new FakeElement();
    return elements[id];
  };
  const timers = new Map();
  const decisions = [];
  let nextId = 1;
  let show;
  const document = {
    documentElement: { dataset: {} },
    getElementById: byId,
    createElement: () => new FakeElement(),
    createTextNode: (text) => ({ textContent: text }),
    addEventListener() {},
  };
  const opened = [];
  const rendered = [];
  const runelayApproval = {
    rendered: async (...call) => {
      rendered.push(call);
    },
    decide: async (id, decision) => {
      decisions.push([id, decision]);
      return statuses.length > 1 ? statuses.shift() : statuses[0];
    },
    later() {},
    openPanel: (id) => opened.push(id),
    onShow: (listener) => {
      show = listener;
    },
    onHide() {},
  };
  new Function("window", "document", "setTimeout", "clearTimeout", source)(
    { runelayApproval },
    document,
    (task, delay) => {
      timers.set(nextId, { task, delay });
      return nextId++;
    },
    (id) => timers.delete(id),
  );
  const elapse = () => {
    for (const [id, { task }] of [...timers]) {
      timers.delete(id);
      task();
    }
  };
  const locked = () => [byId("deny").disabled, byId("authorize").disabled];
  const label = () => byId("authorize-text").children[0].textContent;
  return { byId, rendered, timers, decisions, opened, elapse, locked, label, state: document.documentElement.dataset, show: (request) => show(request) };
};

test("both buttons stay disabled for the guard time of each request", async () => {
  const page = openPage("done");
  await page.show(payload("first"));
  expect(page.locked()).toEqual([true, true]);
  expect([...page.timers.values()][0].delay).toBeGreaterThanOrEqual(600);
  page.elapse();
  expect(page.locked()).toEqual([false, false]);
  await page.show(payload("second"));
  expect(page.locked()).toEqual([true, true]);
  page.elapse();
  expect(page.locked()).toEqual([false, false]);
});

test.each([
  ["cancelled", true],
  ["unavailable", true],
  ["signedOut", true],
  ["failed", false],
])("after %s the panel link is offered: %p", async (status, offered) => {
  const page = openPage(status);
  await page.show(payload("first"));
  page.elapse();
  await page.byId("authorize").listeners.click();
  expect(page.decisions).toEqual([["first", "approve"]]);
  expect(page.byId("message").textContent).toBe(status);
  expect(page.byId("open-panel").hidden).toBe(!offered);
  expect(page.locked()).toEqual([false, false]);
});

test("the finger starts listening by itself after the guard time and no click approves", async () => {
  const page = openPage(new Promise(() => {}));
  await page.show(payload("first", "touchView"));
  expect(page.decisions).toEqual([]);
  expect([...page.timers.values()][0].delay).toBeGreaterThanOrEqual(600);
  page.elapse();
  expect(page.decisions).toEqual([["first", "approve"]]);
  expect(page.locked()).toEqual([false, true]);
  await page.byId("authorize").listeners.click();
  expect(page.decisions.length).toBe(1);
});

test.each(["cancelled", "unavailable"])("a finger that ends as %s gives way to the Mac password", async (status) => {
  const page = openPage(status, "done");
  await page.show(payload("first", "touchView"));
  page.elapse();
  await Bun.sleep(0);
  expect([page.label(), page.locked(), page.byId("open-panel").hidden]).toEqual(["password", [false, false], false]);
  await page.byId("authorize").listeners.click();
  expect(page.decisions.at(-1)).toEqual(["first", "password"]);
  expect([page.state.state, page.label(), page.locked()]).toEqual(["authorized", "authorized", [true, true]]);
});

test("the finger listens again after the server fails", async () => {
  const page = openPage("failed", new Promise(() => {}));
  await page.show(payload("first", "touchView"));
  page.elapse();
  await Bun.sleep(0);
  expect(page.byId("message").textContent).toBe("failed");
  page.elapse();
  expect(page.decisions).toEqual([
    ["first", "approve"],
    ["first", "approve"],
  ]);
});

test("a trusted device asks for the finger again and never for the password", async () => {
  const page = openPage("cancelled", "done");
  await page.show(payload("first", "device"));
  page.elapse();
  await Bun.sleep(0);
  expect([page.label(), page.locked()]).toEqual(["retry", [false, false]]);
  await page.byId("authorize").listeners.click();
  expect(page.decisions).toEqual([
    ["first", "approve"],
    ["first", "approve"],
  ]);
  expect(page.state.state).toBe("authorized");
});

test.each(["fingersChanged", "refused"])("after %s only the panel is left", async (status) => {
  const page = openPage(status);
  await page.show(payload("first", "device"));
  page.elapse();
  await Bun.sleep(0);
  expect([page.label(), page.byId("message").textContent, page.timers.size]).toEqual(["panel", status, 0]);
  await page.byId("authorize").listeners.click();
  expect([page.opened, page.decisions.length]).toEqual([["first"], 1]);
});

test("a protected account without a device key goes to the panel and shows every signed field as text", async () => {
  const page = openPage("done");
  await page.show(payload("first", "panel"));
  page.elapse();
  await page.byId("authorize").listeners.click();
  expect([page.byId("message").textContent, page.opened, page.decisions]).toEqual(["use the panel", ["first"], []]);
  const [label, value] = page.byId("rows").children;
  expect([label.textContent, value.children[0].textContent]).toEqual(["Vault", "<b>Personal</b>"]);
});

test("a known agent shows its logo and an unknown one a neutral mark", async () => {
  const page = openPage("done");
  await page.show(payload("first"));
  expect([page.byId("logo-light").src, page.byId("logo-light").hidden, page.byId("robot-mark").hidden]).toEqual([
    "logos/claude.svg",
    false,
    true,
  ]);
  await page.show(payload("second", "touchId", "my script"));
  expect([page.byId("logo-light").hidden, page.byId("robot-mark").hidden]).toEqual([true, false]);
  for (const [, file] of source.matchAll(/(?:light|dark): "([^"]+)"/g)) {
    expect(existsSync(new URL(`../approval/logos/${file}`, import.meta.url))).toBe(true);
  }
});

test.each(Object.entries(NATIVE_TEXT))("in %s a request without a name only leads to its own page or to a denial", async (_locale, { approval }) => {
  const unnamed = (id) => {
    const base = payload(id, "panel");
    return {
      ...base,
      secret: approval.unnamedSecret,
      labels: { ...base.labels, authorize: { ...approval.authorize, panel: approval.authorize.identify } },
      hints: { ...approval.hints, panel: approval.hints.unnamed },
    };
  };
  const page = openPage("done");
  for (const id of ["first", "second"]) {
    await page.show(unnamed(id));
    page.elapse();
    expect([page.label(), page.byId("message").textContent]).toEqual([approval.authorize.identify[0].text, approval.hints.unnamed]);
    expect([page.locked(), page.byId("open-panel").hidden]).toEqual([[false, false], true]);
    await page.byId("authorize").listeners.click();
  }
  expect([page.opened, page.decisions]).toEqual([["first", "second"], []]);
  await page.byId("deny").listeners.click();
  expect(page.decisions).toEqual([["second", "deny"]]);
});

test("the page reports its whole height, keeps the scroll and starts each request at the top", async () => {
  const page = openPage("cancelled");
  const content = page.byId("content");
  Object.assign(content, { scrollHeight: 800, clientHeight: 500, scrollTop: 120 });
  Object.defineProperty(page.byId("approval"), "offsetHeight", { get: () => ("measuring" in page.state ? 940 : 640) });
  Object.defineProperty(page.byId("mark"), "offsetTop", { get: () => ("measuring" in page.state ? 880 : 580) });
  Object.assign(page.byId("mark"), { offsetLeft: 340, offsetWidth: 36 });
  await page.show(payload("first"));
  expect(page.rendered).toEqual([["first", 940, { x: 340, y: 880, size: 36 }]]);
  expect([content.scrollTop, content["data-scrolls"], "measuring" in page.state]).toEqual([0, true, false]);
  page.elapse();
  content.scrollTop = 90;
  await page.byId("authorize").listeners.click();
  expect(content.scrollTop).toBe(90);
  content.scrollHeight = 500;
  await page.show(payload("second"));
  expect(content["data-scrolls"]).toBe(false);
});

test("only the request text scrolls, the message and both actions stay outside it", async () => {
  const read = (file) => readFileSync(new URL(`../approval/${file}`, import.meta.url), "utf8");
  const parents = {};
  const open = [];
  const track = (element) => {
    const id = element.getAttribute("id");
    if (id) parents[id] = [...open];
    if (!element.canHaveContent || element.selfClosing) return;
    open.push(id);
    element.onEndTag(() => {
      open.pop();
    });
  };
  await new HTMLRewriter().on("main, main *", { element: track }).transform(new Response(read("index.html"))).text();
  for (const id of ["title", "sentence", "card", "secret", "rows"]) expect(parents[id]).toContain("content");
  for (const id of ["status", "open-panel", "deny", "authorize"]) {
    expect(parents[id]).toContain("approval");
    expect(parents[id]).not.toContain("content");
  }
  const css = read("approval.css");
  const rule = (selector) => css.split(`\n${selector} {`)[1].split("}")[0];
  expect(rule(".approval")).toContain("max-height: 100vh");
  expect(rule("[data-measuring] .approval")).toContain("max-height: none");
  expect(rule(".content")).toMatch(/flex: 0 1 auto;\s+min-height: 0;\s+overflow-y: auto/);
  for (const selector of [".status", ".actions"]) expect(rule(selector)).toContain("flex: none");
});
