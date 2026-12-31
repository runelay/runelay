import { AnimatePresence, m } from "motion/react";
import { type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode, useId, useRef, useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";

const ENTER_DELAY = 1;
const LEAVE_GRACE_MS = 200;
const TILE_RADIUS = 8;
const REST_PADDING = 7;
const OPEN_PADDING = 14;

interface IslandCardProps {
  label: string;
  tile: ReactNode;
  delayed?: boolean;
  onEntered?: () => void;
  onDismiss: () => void;
  children?: ReactNode;
}

interface IslandProps extends IslandCardProps {
  open: boolean;
}

export function Island({ open, ...card }: IslandProps) {
  return (
    <div className="pointer-events-none sticky bottom-[var(--nav-lift,0px)] z-40 mt-auto h-0 [:root:has([data-bottom-bar])_&]:hidden">
      <p role="status" className="sr-only">
        {open && card.label}
      </p>
      <div className="absolute inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] flex justify-center">
        <AnimatePresence>{open && <IslandCard key={card.label} {...card} />}</AnimatePresence>
      </div>
    </div>
  );
}

function IslandCard({ label, tile, delayed = false, onEntered, onDismiss, children }: IslandCardProps) {
  const detailId = useId();
  const [expanded, setExpanded] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);

  const focusedInside = () => frame.current?.contains(document.activeElement) ?? false;

  const enter = ({ pointerType }: PointerEvent) => {
    if (pointerType !== "mouse") return;
    clearTimeout(leaving.current);
    setExpanded(true);
  };

  const leave = ({ pointerType }: PointerEvent) => {
    if (pointerType !== "mouse") return;
    leaving.current = setTimeout(() => {
      if (focusedInside() && document.activeElement?.matches(":focus-visible")) return;
      setExpanded(false);
    }, LEAVE_GRACE_MS);
  };

  const focus = ({ target }: FocusEvent) => {
    if (target !== frame.current && target.matches(":focus-visible")) setExpanded(true);
  };

  const blur = ({ currentTarget, relatedTarget }: FocusEvent) => {
    if (!currentTarget.contains(relatedTarget)) setExpanded(false);
  };

  const press = ({ nativeEvent }: MouseEvent) => {
    const byMouse = nativeEvent instanceof window.PointerEvent && nativeEvent.pointerType === "mouse";
    setExpanded((now) => byMouse || !now);
  };

  const listen = (node: HTMLElement | null) => {
    if (!node) return;
    const pressEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!focusedInside() && !frame.current?.matches(":hover")) return;
      if (!expanded) return onDismiss();
      if (focusedInside()) pill.current?.focus();
      setExpanded(false);
    };
    const tapOutside = ({ target }: Event) => {
      if (target instanceof Node && !frame.current?.contains(target)) setExpanded(false);
    };
    window.addEventListener("keydown", pressEscape);
    window.addEventListener("pointerdown", tapOutside);
    return () => {
      window.removeEventListener("keydown", pressEscape);
      window.removeEventListener("pointerdown", tapOutside);
    };
  };

  const heading = (
    <m.span layout="position" layoutDependency={expanded} transition={UI_SPRING} className="flex items-center gap-2.5">
      {tile}
      <span className="truncate text-[13px] leading-5 font-semibold">{label}</span>
    </m.span>
  );

  return (
    <m.div
      ref={frame}
      layoutRoot
      data-island={expanded ? "open" : "rest"}
      role="region"
      aria-label={label}
      tabIndex={-1}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onFocus={focus}
      onBlur={blur}
      initial={{ opacity: 0, y: 32, scale: 0.86 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.94, transition: { duration: 0.18, ease: "easeOut" } }}
      transition={{ ...UI_SPRING, delay: delayed ? ENTER_DELAY : 0 }}
      onAnimationComplete={onEntered}
      className="pointer-events-auto max-w-full origin-bottom outline-none"
    >
      <m.div
        layout
        layoutDependency={expanded}
        transition={UI_SPRING}
        style={{ borderRadius: TILE_RADIUS + (expanded ? OPEN_PADDING : REST_PADDING) }}
        className={cn(
          "dark island-glass relative flex max-w-full flex-col overflow-hidden text-foreground",
          expanded && "w-[22rem]",
        )}
      >
        {children ? (
          <button
            ref={pill}
            type="button"
            aria-expanded={expanded}
            aria-controls={expanded ? detailId : undefined}
            onClick={press}
            className={cn(
              "flex rounded-[inherit] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset",
              expanded ? "px-3.5 pt-3.5 pb-2.5" : "py-[7px] pr-3.5 pl-[7px]",
            )}
          >
            {heading}
          </button>
        ) : (
          <div className="flex py-[7px] pr-3.5 pl-[7px]">{heading}</div>
        )}
        <span ref={listen} hidden />
        <AnimatePresence mode="popLayout" initial={false}>
          {expanded && (
            <m.div
              id={detailId}
              layout="position"
              layoutDependency={expanded}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.22, delay: 0.1 } }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
              className="px-3.5 pb-3.5"
            >
              {children}
            </m.div>
          )}
        </AnimatePresence>
      </m.div>
    </m.div>
  );
}
