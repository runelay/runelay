import { describe, expect, test } from "bun:test";
import { appError, type CreateMemoryInput, createMemorySchema, type MemoryView } from "@runelay/shared";
import { managerAttributes } from "@/components/ui/form/ignored-by-managers";
import { ApiError } from "@/lib/api-client";
import { createWithFreeSlug, memorySlug, numberedSlug } from "@/modules/memory/utils/memory-slug";

const INPUT = createMemorySchema.parse({ name: "Deploy", slug: "deploy", type: "project", body: "x" });
const slugField = createMemorySchema.shape.slug;

const server = (taken: string[]) => {
  const tried: string[] = [];
  return {
    tried,
    create: async (input: CreateMemoryInput) => {
      tried.push(input.slug);
      if (taken.includes(input.slug)) throw new ApiError(appError("ALREADY_EXISTS"));
      return { slug: input.slug } as MemoryView;
    },
  };
};

describe("memory slug", () => {
  test("drops accents, spaces and signs", () => {
    expect(memorySlug("  Revisão de Código: ação & Cia!  ")).toBe("revisao-de-codigo-acao-cia");
  });

  test("stays valid at the length limit, also with a number", () => {
    const slug = memorySlug(`${"a".repeat(119)} ${"b".repeat(80)}`);
    for (const candidate of [slug, numberedSlug(slug, 2), numberedSlug(slug, 10), numberedSlug("a".repeat(120), 3)])
      expect(slugField.safeParse(candidate).success).toBe(true);
    expect(numberedSlug("a".repeat(120), 3)).toEndWith("-3");
  });

  test("is empty when the name has no usable letters", () => {
    expect(memorySlug("记忆 ✨")).toBe("");
  });

  test("takes the next free number on a clash", async () => {
    const { tried, create } = server(["deploy", "deploy-2"]);
    expect((await createWithFreeSlug(INPUT, create)).slug).toBe("deploy-3");
    expect(tried).toEqual(["deploy", "deploy-2", "deploy-3"]);
  });

  test("does not retry on other errors", async () => {
    let calls = 0;
    const create = async () => {
      calls += 1;
      throw new ApiError(appError("FORBIDDEN"));
    };
    await expect(createWithFreeSlug(INPUT, create)).rejects.toThrow();
    expect(calls).toBe(1);
  });
});

test("password managers skip plain fields and keep login fields", () => {
  expect(managerAttributes()).toBeDefined();
  expect(managerAttributes("search", "off")).toBeDefined();
  expect(managerAttributes("password", "off")).toBeUndefined();
  expect(managerAttributes("email")).toBeUndefined();
  expect(managerAttributes("text", "name")).toBeUndefined();
  expect(managerAttributes("text", "one-time-code")).toBeUndefined();
});
