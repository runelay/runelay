import { useLocation } from "@tanstack/react-router";

export const useActiveVault = () => {
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/, "") });
  const vault = useLocation({ select: (location) => (location.search as { vault?: string }).vault });
  const onSecrets = pathname === "/secrets";
  return { onSecrets, vault: onSecrets ? vault : undefined };
};
