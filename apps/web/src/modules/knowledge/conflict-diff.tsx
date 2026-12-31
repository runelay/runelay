import { useT } from "@/lib/i18n";
import { ConflictContext } from "./conflict-context";
import { ConflictDifference } from "./conflict-difference";
import type { ConflictChoice, ConflictChoices, ConflictChunk } from "./conflict-text";

interface ConflictDiffProps {
  chunks: ConflictChunk[];
  choices?: ConflictChoices;
  locked?: boolean;
  onChoose?: (id: number, choice: ConflictChoice) => void;
}

export function ConflictDiff({ chunks, choices, locked, onChoose }: ConflictDiffProps) {
  const t = useT();
  const different = chunks.filter(({ same }) => !same);
  return (
    <div className="grid min-w-0 text-[13px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">
      {chunks.map((chunk) =>
        chunk.same ? (
          <ConflictContext key={chunk.id} lines={chunk.left} />
        ) : (
          <ConflictDifference
            key={chunk.id}
            chunk={chunk}
            label={t("knowledge.difference", { number: different.indexOf(chunk) + 1, total: different.length })}
            choice={choices?.[chunk.id]}
            locked={locked}
            onChoose={onChoose && ((choice) => onChoose(chunk.id, choice))}
          />
        ),
      )}
    </div>
  );
}
