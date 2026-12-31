import type { MemoryView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { MemoryLinkGroup } from "./memory-link-group";

interface MemoryLinksProps {
  memory: MemoryView;
}

export function MemoryLinks({ memory }: MemoryLinksProps) {
  const t = useT();

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="sr-only">{t("memory.links.title")}</h2>
      <MemoryLinkGroup
        label={t("memory.links.outgoing")}
        slugs={memory.links}
        empty={t("memory.links.outgoingEmpty")}
      />
      <MemoryLinkGroup
        label={t("memory.links.incoming")}
        slugs={memory.backlinks}
        empty={t("memory.links.incomingEmpty")}
      />
      {memory.brokenLinks.length > 0 && (
        <MemoryLinkGroup label={t("memory.links.broken")} slugs={memory.brokenLinks} empty="" broken />
      )}
    </section>
  );
}
