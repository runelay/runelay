import type { SecretType, SecretVaultView, SecretView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { useDraftGuard } from "@/modules/drafts/hooks/use-draft-guard";
import { isNameTaken, useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { parseEnv } from "@/modules/secrets/utils/parse-env";
import { isDraftChanged, newSecretDraft, type SecretDraft } from "@/modules/secrets/utils/secret-draft";
import { fieldDraft } from "@/modules/secrets/utils/secret-fields";
import { SecretDraftDialog } from "./secret-draft-dialog";
import { SecretEnvPaste } from "./secret-env-paste";
import { SecretForm, type SecretFormValues } from "./secret-form";
import { SecretTypePicker } from "./secret-type-picker";

type Step =
  { name: "type" } | { name: "paste" } | { name: "form"; type: SecretType; initial: SecretDraft; pasted: boolean };

interface SecretCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vaultId: string | null;
  vaults: SecretVaultView[];
  onCreated: (secret: SecretView) => void;
  onImport?: () => void;
}

const START: Step = { name: "type" };
const SLIDE = { duration: 0.2, ease: [0.2, 0, 0, 1] } as const;

export function SecretCreateDialog({
  open,
  onOpenChange,
  vaultId,
  vaults,
  onCreated,
  onImport,
}: SecretCreateDialogProps) {
  const t = useT();
  const id = useId();
  const { create } = useSecretActions();
  const [step, setStep] = useState<Step>(START);
  const [draft, setDraft] = useState<SecretDraft | null>(null);
  const [envText, setEnvText] = useState("");
  const changed = step.name === "form" && draft !== null && isDraftChanged(draft, step.initial);
  const unsaved = changed || envText.trim() !== "";

  const close = () => {
    setStep(START);
    setDraft(null);
    setEnvText("");
    onOpenChange(false);
  };
  const guard = useDraftGuard(open && unsaved ? (draft ?? envText) : null, close);

  const fill = (type: SecretType, initial: SecretDraft, pasted = false) => {
    setDraft(initial);
    setStep({ name: "form", type, initial, pasted });
  };

  const back = () => {
    setDraft(null);
    setStep(step.name === "form" && step.pasted ? { name: "paste" } : START);
  };

  const leaveToImport = () => {
    close();
    onImport?.();
  };

  const readEnv = () => {
    const fields = parseEnv(envText).fields.map(({ name, value }) => fieldDraft(name, value));
    if (fields.length > 0) fill("env", newSecretDraft("env", vaultId, fields), true);
  };

  const takenName = isNameTaken(create.error) ? create.variables?.name : undefined;

  const save = (type: SecretType, { fields, ...values }: SecretFormValues) =>
    create.mutate(
      { ...values, type, ...(fields && { fields: fields.map(({ name, value = "" }) => ({ name, value })) }) },
      {
        onSuccess: (created) => {
          close();
          onCreated(created);
        },
      },
    );

  const card = step.name === "form" && step.type === "card";
  const heading = {
    type: { title: t("secrets.create.typeTitle"), description: t("secrets.create.typeDescription") },
    paste: { title: t("secrets.create.pasteTitle"), description: t("secrets.create.pasteDescription") },
    form: { title: t(card ? "secrets.form.newCard" : "secrets.newSecret"), description: undefined },
  }[step.name];

  const changeOpen = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (!create.isPending) guard.ask(unsaved, close);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      title={heading.title}
      description={heading.description}
      hideHeader={step.name === "form" && !card}
      contentClassName={
        step.name === "form" ? "gap-3 border-0 p-4 panel-lit sm:max-w-100" : "border-0 panel-lit sm:max-w-lg"
      }
      bodyClassName={step.name === "form" ? "-mx-4 px-4" : undefined}
      footer={
        step.name === "type" ? undefined : (
          <div className="flex gap-2">
            <Button
              variant="glass"
              onClick={() => guard.ask(changed, back)}
              disabled={create.isPending}
              className="h-11 px-4.5 text-sm sm:h-10"
            >
              {t("secrets.create.back")}
            </Button>
            {step.name === "form" ? (
              <Button
                key="save"
                type="submit"
                form={id}
                loading={create.isPending}
                className="h-11 flex-1 text-sm font-semibold sm:h-10"
              >
                {t("secrets.form.submit")}
              </Button>
            ) : (
              <Button
                key="next"
                onClick={readEnv}
                disabled={!parseEnv(envText).fields.length}
                className="h-11 flex-1 text-sm font-semibold sm:h-10"
              >
                {t("secrets.create.next")}
              </Button>
            )}
          </div>
        )
      }
    >
      <div className="-mx-1 -mt-1">
        <AnimatedHeight>
          <AnimatePresence initial={false} mode="popLayout">
            <m.div
              key={step.name}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={SLIDE}
              className="p-1"
            >
              {step.name === "type" && (
                <SecretTypePicker
                  onPick={(type) => fill(type, newSecretDraft(type, vaultId))}
                  onPaste={() => setStep({ name: "paste" })}
                  onImport={onImport && (() => guard.ask(unsaved, leaveToImport))}
                />
              )}
              {step.name === "paste" && <SecretEnvPaste value={envText} onChange={setEnvText} />}
              {step.name === "form" && draft && (
                <SecretForm
                  id={id}
                  type={step.type}
                  draft={draft}
                  vaults={vaults}
                  takenName={takenName}
                  pending={create.isPending}
                  onDraftChange={(change) => setDraft((current) => current && change(current))}
                  onSubmit={(values) => save(step.type, values)}
                />
              )}
            </m.div>
          </AnimatePresence>
        </AnimatedHeight>
      </div>
      <SecretDraftDialog guard={guard} />
    </Dialog>
  );
}
