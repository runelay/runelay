/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { addSourceAccountSchema, sourceNameSchema } from "../source.schema";

describe("sourceNameSchema", () => {
  const named = (typed: string) => sourceNameSchema.safeParse(typed).data;

  test("drops the accents of a name instead of splitting the word", () => {
    expect(named("Oficina logística")).toBe("oficina_logistica");
    expect(named("Ação & Expedição São João")).toBe("acao_expedicao_sao_joao");
    expect(named("Crème brûlée")).toBe("creme_brulee");
    expect(named("logi\u0301stica")).toBe("logistica");
    expect(addSourceAccountSchema.safeParse({ name: "Expedição" }).data).toEqual({ name: "expedicao" });
  });

  test("leaves an identifier that is already stored exactly as it is", () => {
    for (const stored of ["oficina_log_stica", "linear_2", "a", "google_calendar"]) {
      expect(named(stored)).toBe(stored);
    }
  });

  test("still refuses a name without letters or digits and a reserved one", () => {
    expect(sourceNameSchema.safeParse("日本").success).toBe(false);
    expect(sourceNameSchema.safeParse("´`~").success).toBe(false);
    expect(sourceNameSchema.safeParse("Import").success).toBe(false);
    expect(sourceNameSchema.safeParse("  ").success).toBe(false);
  });
});
