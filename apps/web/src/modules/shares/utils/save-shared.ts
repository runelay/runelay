import type { SharePayload } from "@runelay/shared";
import { importedItem } from "@runelay/shared/share-import";
import { ApiError } from "@/lib/api-client";
import { createSecret } from "@/modules/secrets/api/secrets.api";

const NAME_ATTEMPTS = 20;

export const saveSharedSecret = async (payload: SharePayload<"secret">, host: string, attempt = 1): Promise<string> => {
  try {
    return (await createSecret(importedItem("secret", payload, { host, attempt }))).id;
  } catch (error) {
    const taken = error instanceof ApiError && error.code === "ALREADY_EXISTS";
    if (!taken || attempt === NAME_ATTEMPTS) throw error;
    return saveSharedSecret(payload, host, attempt + 1);
  }
};
