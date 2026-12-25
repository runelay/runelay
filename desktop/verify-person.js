import { spawn as spawnProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { win32 } from "node:path";

export const PROBE_TIMEOUT_MS = 10_000;
export const CONFIRM_TIMEOUT_MS = 2 * 60_000;
export const POLKIT_ACTION = "org.freedesktop.policykit.exec";
const MAX_OUTPUT_LENGTH = 4_096;
const PKCHECK_PATHS = ["/usr/bin/pkcheck", "/run/current-system/sw/bin/pkcheck"];
const WINDOWS_ROOT = /^[A-Za-z]:\\[\w .\\-]+$/;
const WINDOWS_ENV = ["SystemDrive", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "USERNAME"];
const WINDOWS_OUTPUT = /^runelay-consent:([A-Za-z]+)(?:\r?\n)?$/;
const WINDOWS_MISSING = new Set(["DeviceNotPresent", "NotConfiguredForUser", "DisabledByPolicy"]);
const WINDOWS_REFUSED = new Set(["Canceled", "RetriesExhausted"]);
const POLKIT_RETAINS = /retains_authorization_after_challenge=/;

const WINDOWS_PRELUDE = [
  "$PSModuleAutoLoadingPreference = 'None'",
  "$ErrorActionPreference = 'Stop'",
  "$ProgressPreference = 'SilentlyContinue'",
  "Import-Module ($PSHOME + '\\Modules\\Microsoft.PowerShell.Utility\\Microsoft.PowerShell.Utility.psd1')",
  "Add-Type -AssemblyName System.Runtime.WindowsRuntime",
  "$verifier = [Windows.Security.Credentials.UI.UserConsentVerifier, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]",
  "function Wait-Operation($operation, $type) {",
  "  $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1",
  "  $task = $method.MakeGenericMethod($type).Invoke($null, @($operation))",
  "  $task.Wait()",
  "  $task.Result",
  "}",
];

export const WINDOWS_PROBE_SCRIPT = [
  ...WINDOWS_PRELUDE,
  "$type = [Windows.Security.Credentials.UI.UserConsentVerifierAvailability, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]",
  "$result = Wait-Operation ($verifier::CheckAvailabilityAsync()) $type",
  "[Console]::Out.Write('runelay-consent:' + $result)",
].join("\n");

export const WINDOWS_CONFIRM_SCRIPT = [
  ...WINDOWS_PRELUDE,
  "$type = [Windows.Security.Credentials.UI.UserConsentVerificationResult, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]",
  "$source = @'",
  "using System;",
  "using System.Runtime.InteropServices;",
  "using System.Runtime.InteropServices.WindowsRuntime;",
  "public static class RunelayConsent {",
  '  [ComImport, Guid("39E050C3-4E74-441A-8DC0-B81104DF949C"), InterfaceType(ComInterfaceType.InterfaceIsIInspectable)]',
  "  public interface IUserConsentVerifierInterop {",
  "    [return: MarshalAs(UnmanagedType.IInspectable)]",
  "    object RequestVerificationForWindowAsync(IntPtr window, [MarshalAs(UnmanagedType.HString)] string message, [In] ref Guid operation);",
  "  }",
  "  public static object Request(Type verifier, IntPtr window, string message) {",
  '    Guid operation = new Guid("FD596FFD-2318-558F-9DBE-D21DF43764A5");',
  "    object factory = WindowsRuntimeMarshal.GetActivationFactory(verifier);",
  "    return ((IUserConsentVerifierInterop)factory).RequestVerificationForWindowAsync(window, message, ref operation);",
  "  }",
  "}",
  "'@",
  "try {",
  "  Add-Type -TypeDefinition $source",
  "  $operation = [RunelayConsent]::Request($verifier, [IntPtr][int64]$env:RUNELAY_CONSENT_WINDOW, $env:RUNELAY_CONSENT_MESSAGE)",
  "} catch {",
  "  $operation = $verifier::RequestVerificationAsync($env:RUNELAY_CONSENT_MESSAGE)",
  "}",
  "$result = Wait-Operation $operation $type",
  "[Console]::Out.Write('runelay-consent:' + $result)",
].join("\n");

export const encodeScript = (script) => Buffer.from(script, "utf16le").toString("base64");

const closedCleanly = ({ ended, code }) => ended === "closed" && code === 0;

export const readWindowsOutput = (result) => (closedCleanly(result) ? (WINDOWS_OUTPUT.exec(result.stdout)?.[1] ?? null) : null);

export const windowsMethod = (result) => (WINDOWS_MISSING.has(readWindowsOutput(result)) ? "button" : "windowsHello");

export const windowsOutcome = (result) => {
  const answer = readWindowsOutput(result);
  if (answer === "Verified") return "confirmed";
  return WINDOWS_REFUSED.has(answer) || result.ended === "timeout" || result.ended === "aborted" ? "cancelled" : "unavailable";
};

export const polkitAsks = ({ ended, code, stdout }) => ended === "closed" && code === 2 && !POLKIT_RETAINS.test(stdout);

export const polkitMethod = (result) =>
  result.ended !== "closed" || polkitAsks(result) || ![0, 1, 2].includes(result.code) ? "systemPassword" : "button";

export const polkitOutcome = (result) => {
  if (closedCleanly(result)) return "confirmed";
  if (result.ended === "timeout" || result.ended === "aborted") return "cancelled";
  return result.ended === "closed" && (result.code === 1 || result.code === 3) ? "cancelled" : "unavailable";
};

export const processStartTime = (stat) => {
  const fields = stat
    .slice(stat.lastIndexOf(")") + 1)
    .trim()
    .split(/\s+/);
  return /^\d+$/.test(fields[19] ?? "") ? fields[19] : null;
};

export const readWindowHandle = (handle) => {
  if (!handle || (handle.length !== 8 && handle.length !== 4)) return "0";
  return handle.length === 8 ? handle.readBigInt64LE().toString() : String(handle.readInt32LE());
};

const runChild = (spawn, command, args, { env, timeoutMs, signal }) =>
  new Promise((resolve) => {
    if (signal?.aborted) return resolve({ ended: "aborted", code: null, stdout: "" });
    let child;
    try {
      child = spawn(command, args, { env, stdio: ["ignore", "pipe", "ignore"], shell: false, windowsHide: true });
    } catch {
      return resolve({ ended: "error", code: null, stdout: "" });
    }
    let stdout = "";
    let timer = null;
    const finish = (ended, code = null) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      resolve({ ended, code, stdout });
    };
    const stop = (ended) => {
      finish(ended);
      child.kill();
    };
    const abort = () => stop("aborted");
    timer = setTimeout(() => stop("timeout"), timeoutMs);
    signal?.addEventListener("abort", abort, { once: true });
    child.stdout.on("data", (chunk) => {
      stdout = `${stdout}${chunk}`.slice(0, MAX_OUTPUT_LENGTH);
    });
    child.on("error", () => finish("error"));
    child.on("close", (code) => finish("closed", code));
  });

const macPrompt =
  ({ systemPreferences, copy, timeoutMs }) =>
  ({ signal }) =>
    new Promise((resolve) => {
      if (signal?.aborted) return resolve("cancelled");
      let timer = null;
      const finish = (outcome) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        resolve(outcome);
      };
      const abort = () => finish("cancelled");
      timer = setTimeout(abort, timeoutMs);
      signal?.addEventListener("abort", abort, { once: true });
      Promise.resolve()
        .then(() => systemPreferences.promptTouchID(copy().reason))
        .then(
          () => finish("confirmed"),
          () => finish("cancelled"),
        );
    });

const macTouchView =
  ({ touchView, touchSpot, copy }) =>
  async ({ signal }) => {
    if (signal?.aborted) return "cancelled";
    const spot = touchSpot();
    if (!spot) return "unavailable";
    const abort = () => {
      touchView.cancel();
      touchView.detach();
    };
    signal?.addEventListener("abort", abort, { once: true });
    try {
      touchView.attach(spot.handle, spot.x, spot.y, spot.size);
      const outcome = await touchView.start(copy().reason);
      return signal?.aborted ? "cancelled" : outcome;
    } catch {
      return "unavailable";
    } finally {
      signal?.removeEventListener("abort", abort);
      if (!signal?.aborted) touchView.detach();
    }
  };

const macVerifier = (options) => {
  const { systemPreferences, touchView } = options;
  const prompt = macPrompt(options);
  const inWindow = macTouchView(options);
  return {
    method: async () => {
      try {
        if (touchView?.available()) return "touchView";
      } catch {}
      try {
        return systemPreferences.canPromptTouchID() ? "touchId" : "password";
      } catch {
        return "password";
      }
    },
    confirm: ({ signal, method }) => (method === "touchView" ? inWindow({ signal }) : prompt({ signal })),
  };
};

const windowsVerifier = ({ spawn, exists, env, copy, windowHandle, timeoutMs }) => {
  const root = WINDOWS_ROOT.test(env.SystemRoot ?? "") ? env.SystemRoot : "C:\\Windows";
  const system = win32.join(root, "System32");
  const shellHome = win32.join(system, "WindowsPowerShell", "v1.0");
  const shell = win32.join(shellHome, "powershell.exe");
  const run = (script, options, extra = {}) =>
    runChild(spawn, shell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encodeScript(script)], {
      ...options,
      env: {
        ...Object.fromEntries(WINDOWS_ENV.filter((name) => env[name]).map((name) => [name, env[name]])),
        SystemRoot: root,
        windir: root,
        PATH: system,
        PSModulePath: win32.join(shellHome, "Modules"),
        ...extra,
      },
    });
  return {
    method: async () => (exists(shell) ? windowsMethod(await run(WINDOWS_PROBE_SCRIPT, { timeoutMs: PROBE_TIMEOUT_MS })) : "button"),
    confirm: async ({ signal }) =>
      windowsOutcome(
        await run(
          WINDOWS_CONFIRM_SCRIPT,
          { timeoutMs, signal },
          { RUNELAY_CONSENT_WINDOW: readWindowHandle(windowHandle()), RUNELAY_CONSENT_MESSAGE: copy().prompt },
        ),
      ),
  };
};

const linuxVerifier = ({ spawn, exists, readFile, env, pid, uid, timeoutMs }) => {
  const command = PKCHECK_PATHS.find((path) => exists(path));
  const subject = () => {
    try {
      const startTime = processStartTime(readFile(`/proc/${pid}/stat`, "utf8"));
      return startTime ? `${pid},${startTime},${uid()}` : null;
    } catch {
      return null;
    }
  };
  const run = (process, args, options) =>
    runChild(spawn, command, ["--action-id", POLKIT_ACTION, "--process", process, ...args], {
      ...options,
      env: { PATH: "/usr/bin:/bin", ...(env.LANG ? { LANG: env.LANG } : {}) },
    });
  const probe = (process, signal) => run(process, [], { timeoutMs: PROBE_TIMEOUT_MS, signal });
  return {
    method: async () => {
      if (!command) return "button";
      const process = subject();
      return process ? polkitMethod(await probe(process)) : "systemPassword";
    },
    confirm: async ({ signal }) => {
      const process = command ? subject() : null;
      if (!process || !polkitAsks(await probe(process, signal))) return signal?.aborted ? "cancelled" : "unavailable";
      return polkitOutcome(await run(process, ["--allow-user-interaction"], { timeoutMs, signal }));
    },
  };
};

const VERIFIERS = { darwin: macVerifier, win32: windowsVerifier, linux: linuxVerifier };

export const createPersonVerifier = ({
  platform = process.platform,
  systemPreferences,
  copy,
  touchView = null,
  touchSpot = () => null,
  windowHandle = () => null,
  spawn = spawnProcess,
  exists = existsSync,
  readFile = readFileSync,
  env = process.env,
  pid = process.pid,
  uid = () => process.getuid(),
  timeoutMs = CONFIRM_TIMEOUT_MS,
}) => {
  const create = VERIFIERS[platform];
  if (!create) return { method: async () => "button", confirm: async () => "unavailable" };
  return create({ systemPreferences, copy, touchView, touchSpot, windowHandle, spawn, exists, readFile, env, pid, uid, timeoutMs });
};
