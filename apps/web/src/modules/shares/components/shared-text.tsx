import { MarkedParts } from "@/components/ui/display/marked-parts";
import { markHidden } from "@/modules/shares/utils/mark-hidden";

export function SharedText({ text }: { text: string }) {
  return <MarkedParts parts={markHidden(text)} />;
}
