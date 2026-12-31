import { useLocation } from "@tanstack/react-router";

export const useActiveVault = () => {
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/, "") });
  const vault = useLocation({ select: (location) => (location.search as { vault?: string }).vault });
  const onSecrets = pathname === "/secrets";
  const onRequests = pathname === "/secrets/requests" || pathname.startsWith("/secrets/requests/");
  return { onSecrets, onRequests, vault: onSecrets ? vault : undefined };
};
