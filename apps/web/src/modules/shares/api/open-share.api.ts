import { appError, type OpenedShareView, type Result } from "@runelay/shared";
import { ApiError } from "@/lib/api-client";

export const requestOpening = async (id: string, access: string, confirm: boolean) => {
  const response = await fetch(`/v1/shares/${encodeURIComponent(id)}/open`, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ access, confirm }),
  });
  const payload = (await response.json().catch(() => null)) as Result<OpenedShareView> | null;
  if (!payload) throw new ApiError(appError("INTERNAL"));
  if (payload.error) throw new ApiError(payload.error, Number(response.headers.get("retry-after")) || 0);
  return payload.data;
};
