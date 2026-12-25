import { expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import { loadTouchView } from "../touch-view.js";
import {
  createPersonVerifier,
  POLKIT_ACTION,
  polkitMethod,
  polkitOutcome,
  processStartTime,
  readWindowHandle,
  WINDOWS_CONFIRM_SCRIPT,
  WINDOWS_PROBE_SCRIPT,
  windowsMethod,
  windowsOutcome,
} from "../verify-person.js";

const closed = (code, stdout = "") => ({ ended: "closed", code, stdout });
const RETAINED = "polkit\\56retains_authorization_after_challenge=1\n";
const STAT = `4242 (runelay (x) y) S ${Array.from({ length: 18 }, (_, index) => index + 1).join(" ")} 987654 0 0`;
const copy = () => ({ reason: "reason", prompt: "Confirm it's you" });

const fakeSpawn = (results) => {
  const calls = [];
  const spawn = (command, args, options) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.killed = false;
    child.kill = () => {
      child.killed = true;
    };
    calls.push({ command, args, options, child });
    const result = results.shift();
    if (result) {
      queueMicrotask(() => {
        if (result.error) return child.emit("error", new Error("spawn"));
        child.stdout.emit("data", Buffer.from(result.stdout ?? ""));
        child.emit("close", result.code);
      });
    }
    return child;
  };
  return { spawn, calls };
};

const linux = (results, options = {}) => {
  const fake = fakeSpawn(results);
  const verifier = createPersonVerifier({
    platform: "linux",
    copy,
    spawn: fake.spawn,
    exists: (path) => path === "/usr/bin/pkcheck",
    readFile: () => STAT,
    env: { LANG: "pt_BR.UTF-8", LD_LIBRARY_PATH: "/tmp/appimage" },
    pid: 4242,
    uid: () => 1000,
    ...options,
  });
  return { ...fake, verifier };
};

const windows = (results, options = {}) => {
  const fake = fakeSpawn(results);
  const handle = Buffer.alloc(8);
  handle.writeBigInt64LE(66_052n);
  const verifier = createPersonVerifier({
    platform: "win32",
    copy,
    spawn: fake.spawn,
    exists: () => true,
    env: { SystemRoot: "D:\\Windows", TEMP: "D:\\Temp", COR_PROFILER: "x" },
    windowHandle: () => handle,
    ...options,
  });
  return { ...fake, verifier };
};

test("windows output must match exactly", () => {
  expect(windowsOutcome(closed(0, "runelay-consent:Verified"))).toBe("confirmed");
  expect(windowsOutcome(closed(0, "runelay-consent:Canceled"))).toBe("cancelled");
  expect(windowsOutcome(closed(0, "runelay-consent:DeviceBusy"))).toBe("unavailable");
  for (const stdout of ["Verified", "runelay-consent:verified", "x runelay-consent:Verified", "runelay-consent:Verified\nmore", ""]) {
    expect(windowsOutcome(closed(0, stdout))).toBe("unavailable");
  }
  expect(windowsOutcome(closed(1, "runelay-consent:Verified"))).toBe("unavailable");
  expect(windowsOutcome({ ended: "timeout", code: null, stdout: "runelay-consent:Verified" })).toBe("cancelled");
});

test("windows drops to the button only on a definitive answer", () => {
  for (const answer of ["DeviceNotPresent", "NotConfiguredForUser", "DisabledByPolicy"]) {
    expect(windowsMethod(closed(0, `runelay-consent:${answer}`))).toBe("button");
  }
  for (const result of [
    closed(0, "runelay-consent:Available"),
    closed(0, "runelay-consent:DeviceBusy"),
    closed(1, "runelay-consent:DeviceNotPresent"),
    { ended: "timeout", code: null, stdout: "" },
  ]) {
    expect(windowsMethod(result)).toBe("windowsHello");
  }
});

test("windows runs the system PowerShell with a fixed script and a clean environment", async () => {
  const { verifier, calls } = windows([closed(0, "runelay-consent:Verified")]);
  expect(await verifier.confirm({})).toBe("confirmed");
  const [{ command, args, options }] = calls;
  expect(command).toBe("D:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
  expect(args.slice(0, -1)).toEqual(["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand"]);
  expect(Buffer.from(args.at(-1), "base64").toString("utf16le")).toBe(WINDOWS_CONFIRM_SCRIPT);
  expect(options.shell).toBe(false);
  expect(options.env).toEqual({
    TEMP: "D:\\Temp",
    SystemRoot: "D:\\Windows",
    windir: "D:\\Windows",
    PATH: "D:\\Windows\\System32",
    PSModulePath: "D:\\Windows\\System32\\WindowsPowerShell\\v1.0\\Modules",
    RUNELAY_CONSENT_WINDOW: "66052",
    RUNELAY_CONSENT_MESSAGE: "Confirm it's you",
  });
});

test("windows scripts never load modules from the user's folder", () => {
  for (const script of [WINDOWS_PROBE_SCRIPT, WINDOWS_CONFIRM_SCRIPT]) {
    const lines = script.split("\n");
    expect(lines[0]).toBe("$PSModuleAutoLoadingPreference = 'None'");
    const load = lines.findIndex((line) => line.startsWith("Import-Module"));
    expect(lines[load]).toBe(
      "Import-Module ($PSHOME + '\\Modules\\Microsoft.PowerShell.Utility\\Microsoft.PowerShell.Utility.psd1')",
    );
    expect(load).toBeLessThan(lines.findIndex((line) => /Add-Type|Select-Object/.test(line)));
  }
});

test("a strange SystemRoot is ignored", async () => {
  const { verifier, calls } = windows([closed(0, "")], { env: { SystemRoot: "\\\\host\\share" } });
  await verifier.method();
  expect(calls[0].command.startsWith("C:\\Windows\\System32\\")).toBe(true);
});

test("window handles are read as numbers", () => {
  expect(readWindowHandle(null)).toBe("0");
  expect(readWindowHandle(Buffer.from([1, 0, 0, 0]))).toBe("1");
});

test("polkit exit codes map to an outcome", () => {
  expect(polkitOutcome(closed(0))).toBe("confirmed");
  expect(polkitOutcome(closed(1))).toBe("cancelled");
  expect(polkitOutcome(closed(3))).toBe("cancelled");
  expect(polkitOutcome(closed(2))).toBe("unavailable");
  expect(polkitOutcome(closed(127))).toBe("unavailable");
  expect(polkitOutcome({ ended: "timeout", code: null, stdout: "" })).toBe("cancelled");
  expect(polkitOutcome({ ended: "error", code: null, stdout: "" })).toBe("unavailable");
});

test("polkit counts only when it asks every time", () => {
  expect(polkitMethod(closed(2))).toBe("systemPassword");
  expect(polkitMethod(closed(2, RETAINED))).toBe("button");
  expect(polkitMethod(closed(0))).toBe("button");
  expect(polkitMethod(closed(1))).toBe("button");
  expect(polkitMethod(closed(127))).toBe("systemPassword");
  expect(polkitMethod({ ended: "timeout", code: null, stdout: "" })).toBe("systemPassword");
});

test("the start time survives spaces and parentheses in the process name", () => {
  expect(processStartTime(STAT)).toBe("987654");
  expect(processStartTime("4242 (runelay) S 1")).toBe(null);
});

test("linux checks that polkit will ask before asking", async () => {
  const { verifier, calls } = linux([closed(2), closed(0)]);
  expect(await verifier.confirm({})).toBe("confirmed");
  const base = ["--action-id", POLKIT_ACTION, "--process", "4242,987654,1000"];
  expect(calls.map(({ command, args }) => [command, args])).toEqual([
    ["/usr/bin/pkcheck", base],
    ["/usr/bin/pkcheck", [...base, "--allow-user-interaction"]],
  ]);
  expect(calls[0].options.env).toEqual({ PATH: "/usr/bin:/bin", LANG: "pt_BR.UTF-8" });
});

test.each([[closed(0)], [closed(2, RETAINED)], [closed(127)]])(
  "linux does not accept an authorization given without asking: %j",
  async (probe) => {
    const { verifier, calls } = linux([probe, closed(0)]);
    expect(await verifier.confirm({})).toBe("unavailable");
    expect(calls.length).toBe(1);
  },
);

test("linux without pkcheck has only the button and never confirms", async () => {
  const { verifier, calls } = linux([], { exists: () => false });
  expect(await verifier.method()).toBe("button");
  expect(await verifier.confirm({})).toBe("unavailable");
  expect(calls).toEqual([]);
});

test("closing the request kills the child process", async () => {
  const { verifier, calls } = linux([closed(2)]);
  const controller = new AbortController();
  const pending = verifier.confirm({ signal: controller.signal });
  await Bun.sleep(0);
  expect(calls.length).toBe(2);
  controller.abort();
  expect(await pending).toBe("cancelled");
  expect(calls[1].child.killed).toBe(true);
});

test("a confirmation that takes too long is killed and does not approve", async () => {
  const { verifier, calls } = windows([], { timeoutMs: 5 });
  expect(await verifier.confirm({})).toBe("cancelled");
  expect(calls[0].child.killed).toBe(true);
});

const mac = (systemPreferences) => createPersonVerifier({ platform: "darwin", copy, systemPreferences });

test("macOS confirms only when the prompt resolves", async () => {
  const reasons = [];
  const accepted = mac({
    canPromptTouchID: () => true,
    promptTouchID: async (reason) => {
      reasons.push(reason);
    },
  });
  expect([await accepted.method(), await accepted.confirm({}), reasons]).toEqual(["touchId", "confirmed", ["reason"]]);
  const refused = mac({
    canPromptTouchID: () => false,
    promptTouchID: async () => {
      throw new Error("cancelled");
    },
  });
  expect([await refused.method(), await refused.confirm({})]).toEqual(["password", "cancelled"]);
});

test("a late macOS answer is ignored once the request closed", async () => {
  let accept;
  const verifier = mac({
    canPromptTouchID: () => true,
    promptTouchID: () =>
      new Promise((resolve) => {
        accept = resolve;
      }),
  });
  const controller = new AbortController();
  const pending = verifier.confirm({ signal: controller.signal });
  await Bun.sleep(0);
  controller.abort();
  accept();
  expect(await pending).toBe("cancelled");
});

const SPOT = { handle: Buffer.alloc(8), x: 340, y: 200, size: 36 };

const macWithView = (view = {}, options = {}) => {
  const log = [];
  const touchView = {
    available: () => true,
    attach: (_handle, ...place) => log.push(["attach", ...place]),
    start: async (reason) => {
      log.push(["start", reason]);
      return "confirmed";
    },
    cancel: () => log.push(["cancel"]),
    detach: () => log.push(["detach"]),
    ...view,
  };
  const systemPreferences = {
    canPromptTouchID: () => true,
    promptTouchID: async () => {
      log.push(["prompt"]);
    },
  };
  const verifier = createPersonVerifier({ platform: "darwin", copy, systemPreferences, touchView, touchSpot: () => SPOT, ...options });
  return { log, verifier };
};

test("macOS listens to the finger inside the window and removes the view afterwards", async () => {
  const { log, verifier } = macWithView();
  expect(await verifier.method()).toBe("touchView");
  expect(await verifier.confirm({ method: "touchView" })).toBe("confirmed");
  expect(log).toEqual([["attach", 340, 200, 36], ["start", "reason"], ["detach"]]);
});

test("macOS keeps the system prompt when the view is missing or cannot listen", async () => {
  const broken = () => {
    throw new Error("no view");
  };
  for (const options of [
    [{}, { touchView: null }],
    [{ available: () => false }, {}],
    [{ available: broken }, {}],
  ]) {
    const { log, verifier } = macWithView(...options);
    expect(await verifier.method()).toBe("touchId");
    expect(await verifier.confirm({ method: "touchId" })).toBe("confirmed");
    expect(log).toEqual([["prompt"]]);
  }
});

test("the Mac password goes through the system prompt", async () => {
  const { log, verifier } = macWithView();
  expect(await verifier.confirm({ method: "password" })).toBe("confirmed");
  expect(log).toEqual([["prompt"]]);
});

test("a view that cannot be placed or fails never confirms", async () => {
  const attach = () => {
    throw new Error("the window is closed");
  };
  expect(await macWithView({ attach }).verifier.confirm({ method: "touchView" })).toBe("unavailable");
  expect(await macWithView({}, { touchSpot: () => null }).verifier.confirm({ method: "touchView" })).toBe("unavailable");
  expect(await macWithView({ start: async () => "unavailable" }).verifier.confirm({ method: "touchView" })).toBe("unavailable");
});

test("closing the request cancels the finger at once and never touches the next view", async () => {
  let finger;
  const { log, verifier } = macWithView({
    start: () =>
      new Promise((resolve) => {
        finger = resolve;
      }),
  });
  const controller = new AbortController();
  const pending = verifier.confirm({ method: "touchView", signal: controller.signal });
  controller.abort();
  expect(log).toEqual([["attach", 340, 200, 36], ["cancel"], ["detach"]]);
  finger("confirmed");
  expect(await pending).toBe("cancelled");
  expect(log.length).toBe(3);
});

test("the native view loads only on macOS and a missing file is not an error", () => {
  const load = (path) => ({ path });
  expect(loadTouchView({ platform: "linux", load })).toBe(null);
  expect(loadTouchView({ platform: "darwin", load }).path.endsWith("touch-id.node")).toBe(true);
  const missing = () => {
    throw new Error("missing");
  };
  expect(loadTouchView({ platform: "darwin", load: missing })).toBe(null);
});
