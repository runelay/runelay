import { splitHidden } from "@/lib/visible-text";
import { MarkedParts } from "./marked-parts";

interface VisibleTextProps {
  text: string;
  keep?: string;
}

export function VisibleText({ text, keep }: VisibleTextProps) {
  return <MarkedParts parts={splitHidden(text, keep)} />;
}
