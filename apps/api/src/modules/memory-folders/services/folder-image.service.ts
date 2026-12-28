import { fail, ok, type Result } from "@runelay/shared";
import {
  FOLDER_IMAGE_MAX_BYTES,
  FOLDER_IMAGE_MESSAGE,
  FOLDER_IMAGE_MISSING_MESSAGE,
  FOLDER_IMAGE_TIMEOUT_MS,
} from "@/modules/memory-folders/constants/memory-folder.constants";
import { findFolderImage } from "@/modules/memory-folders/repositories/memory-folder.repository";
import { ensureMemoryFolder } from "@/modules/memory-folders/services/memory-folder.service";
import { guardedFetch } from "@/modules/sources/utils/guarded-fetch";
import { readBytesLimited } from "@/modules/sources/utils/read-limited";

export const folderImageTransport: { fetch: typeof guardedFetch } = { fetch: guardedFetch };

const imageType = (bytes: Uint8Array) => {
  const head = Buffer.from(bytes.subarray(0, 12)).toString("latin1");
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
  return head.startsWith("RIFF") && head.endsWith("WEBP") ? "image/webp" : null;
};

const decode = (image: string): Uint8Array => Buffer.from(image.slice(image.indexOf(",") + 1), "base64");

const download = async (url: string): Promise<Result<Uint8Array>> => {
  try {
    const response = await folderImageTransport.fetch(url, {
      headers: { accept: "image/png, image/jpeg, image/webp" },
      signal: AbortSignal.timeout(FOLDER_IMAGE_TIMEOUT_MS),
    });
    if (!response.ok) return fail("INVALID_INPUT", `Não foi possível baixar essa imagem: HTTP ${response.status}.`);
    return ok(await readBytesLimited(response, FOLDER_IMAGE_MAX_BYTES));
  } catch (error) {
    return fail("INVALID_INPUT", error instanceof Error ? error.message : FOLDER_IMAGE_MESSAGE);
  }
};

const storedImage = async (image: string): Promise<Result<string>> => {
  const bytes = image.startsWith("https://") ? await download(image) : ok(decode(image));
  if (bytes.error) return bytes;
  const type = imageType(bytes.data);
  if (!type || bytes.data.byteLength > FOLDER_IMAGE_MAX_BYTES) return fail("INVALID_INPUT", FOLDER_IMAGE_MESSAGE);
  return ok(`data:${type};base64,${Buffer.from(bytes.data).toString("base64")}`);
};

export const withStoredImage = async <I extends { image?: string | null }, T>(
  input: I,
  save: (input: I) => Result<T>,
): Promise<Result<T>> => {
  if (!input.image) return save(input);
  const image = await storedImage(input.image);
  return image.error ? image : save({ ...input, image: image.data });
};

export const readFolderImage = (
  organizationId: string,
  id: string,
  viewerId: string | null,
): Result<{ bytes: Uint8Array; type: string }> => {
  const folder = ensureMemoryFolder(organizationId, id, viewerId);
  if (folder.error) return folder;
  const image = findFolderImage(organizationId, id);
  if (image.error) return image;
  const bytes = image.data ? decode(image.data) : null;
  const type = bytes && imageType(bytes);
  return bytes && type ? ok({ bytes, type }) : fail("NOT_FOUND", FOLDER_IMAGE_MISSING_MESSAGE);
};
