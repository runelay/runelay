import type { SharePayload } from "@runelay/shared";

export const WHOLE_SECRET = "";

export const sharedFields = (payload: SharePayload<"secret">) =>
  "fields" in payload ? payload.fields : [{ name: WHOLE_SECRET, value: payload.value }];
