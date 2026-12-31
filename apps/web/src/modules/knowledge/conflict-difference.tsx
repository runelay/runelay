import type { CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { ConflictChoiceRow } from "./conflict-choice-row";
import { ConflictLines } from "./conflict-lines";
import type { ConflictChoice, ConflictChunk } from "./conflict-text";

const PLAIN_ABOVE = 120;

interface ConflictDifferenceProps {
  chunk: ConflictChunk;
  label: string;
  choice?: ConflictChoice;
  locked?: boolean;
  onChoose?: (choice: ConflictChoice) => void;
}

export function ConflictDifference({ chunk, label, choice, locked, onChoose }: ConflictDifferenceProps) {
  const t = useT();
  const { left, right } = chunk;
  const size = Math.max(left.length, right.length);
  const plain = size > PLAIN_ABOVE;
  return (
    <section aria-label={label}>
      {onChoose && <ConflictChoiceRow label={label} choice={choice} locked={locked} onChoose={onChoose} />}
      <div
        className="grid sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-[repeat(var(--rows),auto)]"
        style={{ "--rows": plain ? 1 : size } as CSSProperties}
      >
        {left.length > 0 && <span className="sr-only">{t("knowledge.onlyFirst")}</span>}
        <ConflictLines lines={left} peers={right} removed plain={plain} faded={choice === "right"} />
        {right.length > 0 && <span className="sr-only">{t("knowledge.onlySecond")}</span>}
        <ConflictLines lines={right} peers={left} removed={false} plain={plain} faded={choice === "left"} />
      </div>
    </section>
  );
}
