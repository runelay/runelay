import { attemptSync } from "@runelay/shared";
import { isRecord } from "@/modules/sources/utils/openapi-document";

const accepts = (header: string, type: string) =>
  header.split(",").some((entry) => {
    const [media, ...parameters] = entry
      .toLowerCase()
      .split(";")
      .map((value) => value.trim());
    const q = parameters.find((p) => /^q\s*=/.test(p))?.split("=")[1];
    return media === type && (q === undefined || (Number(q) > 0 && Number(q) <= 1));
  });
export const streamableCall = (accept: string, body: string) => {
  if (!accepts(accept, "text/event-stream") || !accepts(accept, "application/json")) return null;
  const message = attemptSync((): unknown => JSON.parse(body), "INVALID_INPUT").data;
  if (
    !isRecord(message) ||
    message.jsonrpc !== "2.0" ||
    message.method !== "tools/call" ||
    !isRecord(message.params) ||
    typeof message.params.name !== "string"
  )
    return null;
  return typeof message.id === "string" || typeof message.id === "number" ? message.id : null;
};
const encoder = new TextEncoder();
const heartbeat = encoder.encode(": keep-alive\n\n");
export const respondToCall = async (
  response: Promise<Response>,
  id: string | number,
  detach: () => void,
  delay = 5000,
) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const threshold = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), delay);
  });
  const fast = await Promise.race([response, threshold]).finally(() => clearTimeout(timer));
  if (fast) return fast;
  detach();
  let interval: ReturnType<typeof setInterval> | undefined;
  let closed = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(heartbeat);
      interval = setInterval(() => {
        if ((controller.desiredSize ?? 0) > 0) controller.enqueue(heartbeat);
      }, delay);
      const finish = (message: unknown) => {
        clearInterval(interval);
        if (closed) return;
        controller.enqueue(encoder.encode("event: message\ndata: " + JSON.stringify(message) + "\n\n"));
        controller.close();
        closed = true;
      };
      void response
        .then((res) => res.json())
        .then(finish, () => finish({ jsonrpc: "2.0", id, error: { code: -32603, message: "Internal error" } }));
    },
    cancel() {
      closed = true;
      clearInterval(interval);
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
};
