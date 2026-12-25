import type { ShareKind, ShareView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { ShareLinkRow } from "./share-link-row";

interface ShareLinkGroupProps {
  kind: ShareKind;
  title: string;
  shares: ShareView[];
  myId?: string;
  onCancel: (shareId: string) => void;
}

export function ShareLinkGroup({ kind, title, shares, myId, onCancel }: ShareLinkGroupProps) {
  return (
    <AnimatePresence initial={false}>
      {shares.length > 0 && (
        <m.section
          key="group"
          aria-label={title}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={UI_SPRING}
          className="overflow-hidden"
        >
          <h3 className="px-1 pt-5 pb-2 text-[12.5px] text-muted-foreground">{title}</h3>
          <ul className="overflow-hidden rounded-xl bg-foreground/[0.04] [&>*+*]:hairline-t">
            <AnimatePresence initial={false}>
              {shares.map((share) => (
                <m.li
                  key={share.id}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ ...UI_SPRING, mass: 0.7 }}
                  className="overflow-hidden"
                >
                  <ShareLinkRow
                    kind={kind}
                    share={share}
                    mine={!myId || share.creatorId === myId}
                    onCancel={() => onCancel(share.id)}
                  />
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </m.section>
      )}
    </AnimatePresence>
  );
}
