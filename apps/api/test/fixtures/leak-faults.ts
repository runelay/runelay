import { Database } from "bun:sqlite";

const stringify = JSON.stringify;

JSON.stringify = ((value: unknown, ...rest: []) => {
  if (typeof value === "string" && value.startsWith("throw-error-"))
    throw Object.assign(new Error(`cannot store ${value}`, { cause: new Error(value) }), {
      request: { body: value },
      params: [value],
    });
  if (typeof value === "string" && value.startsWith("throw-raw-")) throw value;
  return stringify(value, ...rest);
}) as typeof JSON.stringify;

const query = Database.prototype.query;

Database.prototype.query = function (this: Database, sql: string) {
  const statement = query.call(this, sql);
  if (!sql.includes("INSERT INTO user_secrets")) return statement;
  return new Proxy(statement, {
    get: (target, property) => {
      const member = Reflect.get(target, property, target) as unknown;
      if (typeof member !== "function") return member;
      return (...params: unknown[]) => {
        if (params.some((param) => typeof param === "string" && param.startsWith("bound-")))
          throw Object.assign(new Error(`constraint failed with ${params.join(", ")}`), { params });
        return (member as (...values: unknown[]) => unknown).apply(target, params);
      };
    },
  });
} as typeof Database.prototype.query;

process.on("SIGUSR2", async () => {
  const { sendTelemetryPing } = await import("@/modules/system/services/telemetry.service");
  await sendTelemetryPing();
});
