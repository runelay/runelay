import { useLocation } from "@tanstack/react-router";
import { categoryForPath } from "./nav-items";

export const useActiveCategory = () => {
  const pathname = useLocation({ select: (location) => location.pathname });
  return categoryForPath(pathname);
};
