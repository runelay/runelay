import type { SharePayload } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { MEMORY_TYPE_LABEL } from "@/modules/memory/constants/memory.constants";
import { SharedTextCard } from "./shared-text-card";

interface SharedMemoryCardProps {
  payload: SharePayload<"memory">;
  className: string;
}

export function SharedMemoryCard({ payload, className }: SharedMemoryCardProps) {
  const t = useT();
  const { type, description, body } = payload;
  return (
    <SharedTextCard title={t(MEMORY_TYPE_LABEL[type])} description={description} text={body} className={className} />
  );
}
