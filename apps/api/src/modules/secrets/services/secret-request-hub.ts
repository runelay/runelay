import type { WSContext, WSEvents } from "hono/ws";
import { SECRET_SOCKET_CHANGED } from "@/modules/secrets/constants/secret-request.constants";

const socketsByOwner = new Map<string, Set<WSContext>>();

export const notifySecretOwner = (ownerId: string) => {
  for (const socket of socketsByOwner.get(ownerId) ?? []) socket.send(SECRET_SOCKET_CHANGED);
};

export const notifySecretOwners = (ownerIds: Iterable<string>) => {
  for (const ownerId of new Set(ownerIds)) notifySecretOwner(ownerId);
};

const addSocket = (ownerId: string, socket: WSContext) => {
  const sockets = socketsByOwner.get(ownerId) ?? new Set<WSContext>();
  sockets.add(socket);
  socketsByOwner.set(ownerId, sockets);
};

const removeSocket = (ownerId: string, socket: WSContext) => {
  const sockets = socketsByOwner.get(ownerId);
  sockets?.delete(socket);
  if (sockets?.size === 0) socketsByOwner.delete(ownerId);
};

export const secretSocketEvents = (ownerId: string): WSEvents => {
  let opened: WSContext | undefined;
  return {
    onOpen: (_event, socket) => {
      opened = socket;
      addSocket(ownerId, socket);
    },
    onMessage: ({ data }, socket) => {
      if (data === "ping") socket.send("pong");
    },
    onClose: () => {
      if (opened) removeSocket(ownerId, opened);
    },
  };
};
