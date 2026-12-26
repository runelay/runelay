import { describe, expect, test } from "bun:test";
import { type ErrorCode, fail, ok, type Result } from "@runelay/shared";
import { EXECUTE_LIMITS, UNSETTLED_TOOL_CODE } from "@/modules/gateway/constants/sandbox.constants";
import { runInSandbox } from "@/modules/gateway/sandbox/run-in-sandbox";
import type { ToolFn, ToolNamespace } from "@/modules/gateway/types/gateway.types";
import type { SandboxLimits } from "@/modules/gateway/types/sandbox.types";

const limits: SandboxLimits = { ...EXECUTE_LIMITS, cpuMs: 300, wallMs: 2_000 };

const never = new Promise<Result<unknown>>(() => {});

const held = () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<Result<unknown>>();
  let calls = 0;
  const tool: ToolFn = () => {
    calls += 1;
    started.resolve();
    return release.promise;
  };
  return { tool, started: started.promise, release: release.resolve, calls: () => calls };
};

const watching = (tools: ToolNamespace, code: string, overrides: Partial<SandboxLimits> = {}) => {
  const settled: (ErrorCode | null)[] = [];
  let answered = false;
  const output = runInSandbox(
    code,
    tools,
    { ...limits, ...overrides },
    { sources: new Set(["crm"]), onSettled: (errorCode) => settled.push(errorCode) },
  ).finally(() => {
    answered = true;
  });
  return { output, settled, answered: () => answered };
};

const lazy =
  (methods: Record<string, ToolFn>) =>
  async (name: string): Promise<Result<ToolFn>> => {
    const method = methods[name];
    return method ? ok(method) : fail("TOOL_NOT_FOUND", name);
  };

describe("connector calls dispatched before the code returns", () => {
  test("a call the code did not await is counted once it settles, without running again", async () => {
    const late = held();
    const run = watching({ crm: lazy({ late: late.tool }) }, `crm.late({ id: 1 }); return "early";`);
    await late.started;
    await Bun.sleep(40);
    expect(run.answered()).toBe(false);
    expect(run.settled).toEqual([]);
    late.release(fail("TOOL_FAILED", "upstream down"));
    expect(await run.output).toEqual({ data: { result: "early", logs: [] }, error: null });
    expect(run.settled).toEqual(["TOOL_FAILED"]);
    expect(late.calls()).toBe(1);
  });

  test("a batch mixing awaited and unawaited calls counts each one in dispatch order", async () => {
    const lateOk = held();
    const lateRefused = held();
    const tools: ToolNamespace = {
      crm: lazy({
        read: async () => ok({ id: 1 }),
        broken: async () => fail("TOOL_FAILED", "upstream down"),
        late_ok: lateOk.tool,
        late_refused: lateRefused.tool,
      }),
    };
    const run = watching(
      tools,
      `crm.late_ok();
       const read = await crm.read();
       crm.late_refused();
       const [broken, missing] = await Promise.all([crm.broken(), crm.nope()]);
       return [read.data.id, broken.error.code, missing.error.code];`,
    );
    await Promise.all([lateOk.started, lateRefused.started]);
    lateRefused.release(fail("APPROVAL_REQUIRED"));
    await Bun.sleep(40);
    expect(run.answered()).toBe(false);
    lateOk.release(ok({ id: 2 }));
    expect((await run.output).data?.result).toEqual([1, "TOOL_FAILED", "TOOL_NOT_FOUND"]);
    expect(run.settled).toEqual([null, null, "APPROVAL_REQUIRED", "TOOL_FAILED", "TOOL_NOT_FOUND"]);
  });

  test("local helpers and unwatched namespaces are never waited for", async () => {
    let helperCalls = 0;
    const tools: ToolNamespace = {
      runelay: {
        read_secret: () => {
          helperCalls += 1;
          return never;
        },
      },
      codemode: lazy({ search: () => never }),
      crm: lazy({ read: async () => ok(1) }),
    };
    const run = watching(
      tools,
      `runelay.read_secret({ name: "x" }); codemode.search(); return (await crm.read()).data;`,
    );
    expect(await run.output).toEqual({ data: { result: 1, logs: [] }, error: null });
    expect(run.settled).toEqual([null]);
    expect(helperCalls).toBe(1);
  });

  test("code that calls no connector answers as before, also without a watch", async () => {
    const watchedRun = watching({ crm: lazy({}) }, `console.log("plain"); return 1 + 1;`);
    expect(await watchedRun.output).toEqual({ data: { result: 2, logs: ["plain"] }, error: null });
    expect(watchedRun.settled).toEqual([]);
    const late = held();
    const unwatched = await runInSandbox(`crm.late(); return "free";`, { crm: lazy({ late: late.tool }) }, limits);
    expect(unwatched).toEqual({ data: { result: "free", logs: [] }, error: null });
    late.release(ok(null));
  });

  test("a failure of the code answers at once and counts nothing", async () => {
    const late = held();
    const run = watching({ crm: lazy({ late: late.tool }) }, `crm.late(); throw new Error("boom");`);
    expect((await run.output).error).toMatchObject({ code: "EXECUTE_FAILED", message: "Error: boom" });
    expect(run.settled).toEqual([]);
    late.release(ok(null));
  });

  test("a call still open at the wall limit counts as failed and the answer keeps the result", async () => {
    const startedAt = performance.now();
    const run = watching(
      { crm: lazy({ stuck: () => never, read: async () => ok(1) }) },
      `crm.stuck(); await crm.read(); return "kept";`,
      {
        wallMs: 300,
      },
    );
    expect(await run.output).toEqual({ data: { result: "kept", logs: [] }, error: null });
    expect(run.settled).toEqual([UNSETTLED_TOOL_CODE, null]);
    expect(performance.now() - startedAt).toBeLessThan(1_500);
  });

  test("a late answer never reaches the next job of the same worker", async () => {
    const late = held();
    const first = watching({ crm: lazy({ late: late.tool }) }, `crm.late(); return "first";`);
    await late.started;
    await Bun.sleep(40);
    const second = await runInSandbox(
      `const pending = crm.fresh(); return (await pending).data;`,
      { crm: lazy({ fresh: async () => ok("second") }) },
      limits,
    );
    expect(second).toEqual({ data: { result: "second", logs: [] }, error: null });
    late.release(ok("stale"));
    expect((await first.output).data?.result).toBe("first");
    const third = await runInSandbox(
      `return (await crm.fresh()).data;`,
      { crm: lazy({ fresh: async () => ok("third") }) },
      limits,
    );
    expect(third.data?.result).toBe("third");
    expect(first.settled).toEqual([null]);
  });
});
