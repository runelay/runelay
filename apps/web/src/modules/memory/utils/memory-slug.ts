import type { CreateMemoryInput, MemoryView } from "@runelay/shared";
import { ApiError } from "@/lib/api-client";
import { slugify } from "@/lib/slugify";

const SLUG_MAX = 120;
const ATTEMPTS = 50;

export const memorySlug = (value: string) => slugify(value, SLUG_MAX);

export const numberedSlug = (slug: string, count: number) => {
  if (count === 1) return slug;
  const suffix = `-${count}`;
  return `${slugify(slug, SLUG_MAX - suffix.length)}${suffix}`;
};

export const isSlugTaken = (error: unknown) => error instanceof ApiError && error.code === "ALREADY_EXISTS";

export const createWithFreeSlug = async (
  input: CreateMemoryInput,
  create: (input: CreateMemoryInput) => Promise<MemoryView>,
  count = 1,
): Promise<MemoryView> => {
  try {
    return await create({ ...input, slug: numberedSlug(input.slug, count) });
  } catch (error) {
    if (!isSlugTaken(error) || count === ATTEMPTS) throw error;
    return createWithFreeSlug(input, create, count + 1);
  }
};
