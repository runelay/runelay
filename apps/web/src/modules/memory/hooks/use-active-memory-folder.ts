import { useLocation } from "@tanstack/react-router";

export type FolderLibrary = "/memory" | "/skills";

export const useActiveMemoryFolder = () => {
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/, "") });
  const folder = useLocation({ select: (location) => (location.search as { folder?: string }).folder });
  const library: FolderLibrary = pathname === "/skills" || pathname.startsWith("/skills/") ? "/skills" : "/memory";
  const onList = pathname === library;
  return { library, onList, folder: onList ? folder : undefined };
};
