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

export const createWithFreeSlug = async <Input extends { slug: string }, Created>(
  input: Input,
  create: (input: Input) => Promise<Created>,
  taken = isSlugTaken,
  count = 1,
): Promise<Created> => {
  try {
    return await create({ ...input, slug: numberedSlug(input.slug, count) });
  } catch (error) {
    if (!taken(error) || count === ATTEMPTS) throw error;
    return createWithFreeSlug(input, create, taken, count + 1);
  }
};
