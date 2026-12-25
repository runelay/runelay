import type { SecretRequestView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { SecretGroupHeading } from "./secret-group-heading";
import { SecretRequestRow } from "./secret-request-row";

interface SecretRequestListProps {
  waiting: SecretRequestView[];
  decided?: SecretRequestView;
  selectedId?: string;
  opened: boolean;
}

export function SecretRequestList({ waiting, decided, selectedId, opened }: SecretRequestListProps) {
  const t = useT();
  const groups = [
    { label: "secrets.requests.waiting" as const, items: waiting },
    { label: "secrets.requests.decided" as const, items: decided ? [decided] : [] },
  ].filter(({ items }) => items.length > 0);

  return (
    <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--island-space,0px))]">
      <header className="flex h-15 shrink-0 items-center px-2 lg:h-12 lg:pt-1">
        <h1 className="text-[13px] font-semibold">{t("secrets.requests.title")}</h1>
      </header>
      {groups.map(({ label, items }) => (
        <section key={label}>
          <SecretGroupHeading label={t(label)} />
          <ul className="flex flex-col gap-px">
            <AnimatePresence initial={false} mode="popLayout">
              {items.map((request) => (
                <m.li
                  key={request.id}
                  layout="position"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ ...UI_SPRING, mass: 0.7 }}
                >
                  <SecretRequestRow request={request} active={request.id === selectedId} opened={opened} />
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}
