import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { TeamPermission } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { type ComponentProps, createContext, useContext } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/action/button";
import { useVerifiedData } from "@/lib/use-verified-data";
import { meQuery } from "@/modules/auth/api/session.api";

export interface ActionTarget {
  leading: HTMLDivElement;
  node: HTMLDivElement;
  close: () => void;
}

export const MobileActionTarget = createContext<ActionTarget | null | undefined>(undefined);

export function useMobileAction() {
  const dock = useContext(MobileActionTarget);
  return { mobile: dock !== undefined, dock };
}

export function usePagePermission(permission: TeamPermission, desktopDefault = false) {
  const mobile = useContext(MobileActionTarget) !== undefined;
  const session = useQuery(meQuery);
  const verified = useVerifiedData(session);
  const me = mobile ? verified : session.data;
  return (!mobile && desktopDefault) || Boolean(me?.organization.permissions.includes(permission));
}

export function MobileCreateButton({
  children,
  icon = Add01Icon,
  ...props
}: ComponentProps<typeof Button> & { icon?: IconSvgElement }) {
  const { dock } = useMobileAction();
  if (dock === undefined) return children ? <Button {...props}>{children}</Button> : null;
  if (!dock) return null;
  return createPortal(
    <Button
      {...props}
      type="button"
      variant="ghost"
      size="default"
      className="min-h-11 w-full justify-start gap-2.5 rounded-xl px-3 text-foreground"
      onClick={(event) => {
        props.onClick?.(event);
        dock.close();
      }}
    >
      <HugeiconsIcon icon={icon} strokeWidth={1.8} aria-hidden className="size-[18px]" />
      {props["aria-label"]}
    </Button>,
    dock.node,
  );
}
