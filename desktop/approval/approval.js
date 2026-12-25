const bridge = window.runelayApproval;
const byId = (id) => document.getElementById(id);
const page = document.documentElement.dataset;
const DECISION_DELAY_MS = 650;
const RETRY_DELAY_MS = 100;
const FINGER = "touchView";
const ERROR_STATUSES = new Set(["cancelled", "unavailable", "signedOut", "failed"]);
const PANEL_STATUSES = new Set(["cancelled", "unavailable", "signedOut"]);
const UNCONFIRMED_STATUSES = new Set(["cancelled", "unavailable"]);
const MARKS = { touchView: "finger", touchId: "lock", password: "lock", windowsHello: "face", systemPassword: "lock" };
const LOGOS = [
  { pattern: /claude/i, light: "claude.svg", dark: "claude.svg" },
  { pattern: /codex|openai|chatgpt/i, light: "openai-light.svg", dark: "openai-dark.svg", large: true },
  { pattern: /grok/i, light: "grok-light.svg", dark: "grok-dark.svg" },
  { pattern: /cursor/i, light: "cursor-light.svg", dark: "cursor-dark.svg" },
  { pattern: /gemini/i, light: "gemini.svg", dark: "gemini.svg" },
  { pattern: /antigravity/i, light: "antigravity.svg", dark: "antigravity.svg" },
  { pattern: /opencode/i, light: "opencode.png", dark: "opencode.png" },
];
let current = null;
let timer = null;
let method = null;

const textPart = (part) => {
  if (part.name === undefined) return document.createTextNode(part.text);
  const name = document.createElement("bdi");
  name.textContent = part.name;
  return name;
};

const setText = (id, parts) => byId(id).replaceChildren(...parts.map(textPart));

const showLogo = (agent) => {
  const logo = LOGOS.find(({ pattern }) => pattern.test(agent));
  byId("robot-mark").toggleAttribute("hidden", Boolean(logo));
  for (const theme of ["light", "dark"]) {
    const image = byId(`logo-${theme}`);
    image.hidden = !logo;
    if (!logo) continue;
    image.src = `logos/${logo[theme]}`;
    image.classList.toggle("large", Boolean(logo.large));
  }
};

const setMethod = (next) => {
  method = next;
  const mark = MARKS[next] ?? "none";
  page.mark = mark;
  if (mark === "lock" || mark === "face") byId("glyph-shape").setAttribute("href", `#${mark}`);
  setText("authorize-text", current.labels.authorize[next]);
};

const setMessage = (message, withPanel = false) => {
  byId("message").textContent = message;
  byId("open-panel").hidden = !withPanel;
  byId("status").hidden = !message;
};

const lock = (locked) => {
  byId("deny").disabled = locked;
  byId("authorize").disabled = locked || method === FINGER;
};

const layout = (request) => {
  const { offsetLeft, offsetTop, offsetWidth } = byId("mark");
  return bridge.rendered(request.id, byId("approval").offsetHeight, { x: offsetLeft, y: offsetTop, size: offsetWidth });
};

const clear = () => {
  clearTimeout(timer);
  current = null;
  byId("deny").disabled = true;
  byId("authorize").disabled = true;
};

const authorized = () => {
  page.state = "authorized";
  page.mark = "check";
  byId("glyph-shape").setAttribute("href", "#check");
  setText("authorize-text", current.labels.authorized);
  setMessage("");
  lock(true);
  byId("authorize").disabled = true;
};

const listen = (request, delay) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (current === request) send(request, "approve");
  }, delay);
};

const send = async (request, decision) => {
  const status = await bridge.decide(request.id, decision).catch(() => "failed");
  if (current !== request) return;
  if (status === "done" && decision !== "deny") {
    authorized();
    return layout(request);
  }
  if (status === "early" && method === FINGER) return listen(request, RETRY_DELAY_MS);
  if (status !== "early" && !ERROR_STATUSES.has(status)) return;
  page.state = "ready";
  if (method === FINGER && UNCONFIRMED_STATUSES.has(status)) setMethod("password");
  lock(false);
  setMessage(request.errors[status] ?? "", PANEL_STATUSES.has(status));
  await layout(request);
  if (current === request && method === FINGER) listen(request, RETRY_DELAY_MS);
};

const show = async (request) => {
  clear();
  current = request;
  document.documentElement.lang = request.locale;
  delete page.shown;
  page.state = "ready";
  page.material = request.material;
  byId("title").textContent = request.title;
  showLogo(request.agent);
  setText("sentence", request.sentence);
  byId("secret").textContent = request.secret;
  byId("detail").textContent = request.detail;
  byId("deny").textContent = request.labels.deny;
  byId("open-panel").textContent = request.labels.openPanel;
  setMethod(request.method);
  setMessage("");
  byId("approval").focus();
  await layout(request);
  if (current !== request) return;
  page.shown = "";
  timer = setTimeout(() => {
    if (current !== request) return;
    lock(false);
    if (method === FINGER) send(request, "approve");
  }, DECISION_DELAY_MS);
};

const authorize = async () => {
  const request = current;
  if (!request || method === FINGER) return;
  clearTimeout(timer);
  byId("authorize").disabled = true;
  setMessage("");
  if (method !== "button") {
    page.state = "waiting";
    setText("authorize-text", request.labels.waiting);
    setMessage(request.hints[method] ?? "");
  }
  const chosen = method;
  const decision = request.method === FINGER ? "password" : "approve";
  layout(request);
  await send(request, decision);
  if (current === request && page.state === "ready") setMethod(chosen);
};

const deny = () => {
  const request = current;
  if (!request) return;
  clearTimeout(timer);
  lock(true);
  byId("authorize").disabled = true;
  send(request, "deny");
};

byId("authorize").addEventListener("click", authorize);
byId("deny").addEventListener("click", deny);
byId("open-panel").addEventListener("click", () => {
  if (current) bridge.openPanel(current.id);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (current) bridge.later(current.id);
});
bridge.onShow(show);
bridge.onHide(clear);
