import { useState } from "react";
import { type UnlockPrompt, useUnlock } from "@/modules/protection/stores/unlock.store";
import { SetupDialog } from "./setup-dialog";
import { UnlockDialog } from "./unlock-dialog";

const IDLE: UnlockPrompt = { id: 0, kind: "unlock", recoverable: false, subject: null, freshCode: false };

export function ProtectionDialogs() {
  const { prompt } = useUnlock();
  const [last, setLast] = useState(IDLE);
  if (prompt?.kind === "unlock" && prompt !== last) setLast(prompt);

  return (
    <div className="contents">
      <UnlockDialog open={prompt?.kind === "unlock"} prompt={last} />
      <SetupDialog open={prompt?.kind === "setup"} />
    </div>
  );
}
