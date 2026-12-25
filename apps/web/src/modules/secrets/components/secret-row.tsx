import { Link, type LinkOptions } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SecretRowProps {
  link: LinkOptions;
  icon: ReactNode;
  title: ReactNode;
  detail: string;
  note?: ReactNode;
  active: boolean;
}

export function SecretRow({ link, icon, title, detail, note, active }: SecretRowProps) {
  return (
    <Link
      {...link}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-13 items-center gap-2.5 rounded-lg px-2 py-1.5 outline-none transition-[background-color,scale] duration-150 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-inset sm:min-h-11",
        active ? "lg:bg-foreground/[0.07]" : "hover:bg-foreground/[0.04]",
      )}
    >
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] leading-[17px] font-medium">{title}</span>
        <span className="truncate text-[11.5px] leading-[15px] text-muted-foreground">{detail}</span>
        {note && <span className="text-[11.5px] leading-[15px] wrap-anywhere">{note}</span>}
      </span>
    </Link>
  );
}
