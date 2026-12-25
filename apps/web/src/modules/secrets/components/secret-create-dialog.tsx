import type { SecretType, SecretVaultView, SecretView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { isNameTaken, useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { parseEnv } from "@/modules/secrets/utils/parse-env";
import { type FieldDraft, fieldDraft } from "@/modules/secrets/utils/secret-fields";
import { SecretEnvPaste } from "./secret-env-paste";
import { SecretForm, type SecretFormValues } from "./secret-form";
import { SecretTypePicker } from "./secret-type-picker";

type Step = { name: "type" } | { name: "paste" } | { name: "form"; type: SecretType; fields?: FieldDraft[] };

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
  const [envText, setEnvText] = useState("");

  const close = (next: boolean) => {
    if (!next) setEnvText("");
    onOpenChange(next);
  };

  const back = () => setStep(step.name === "form" && step.fields ? { name: "paste" } : START);

  const readEnv = () => {
    const fields = parseEnv(envText).fields.map(({ name, value }) => fieldDraft(name, value));
    if (fields.length > 0) setStep({ name: "form", type: "env", fields });
  };

  const takenName = isNameTaken(create.error) ? create.variables?.name : undefined;

  const save = (type: SecretType, { fields, ...values }: SecretFormValues) =>
    create.mutate(
      { ...values, type, ...(fields && { fields: fields.map(({ name, value = "" }) => ({ name, value })) }) },
      {
        onSuccess: (created) => {
          close(false);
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

  return (
    <Dialog
      open={open}
      onOpenChange={close}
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
            <Button variant="glass" onClick={back} disabled={create.isPending} className="h-11 px-4.5 text-sm sm:h-10">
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
                  onPick={(type) => setStep({ name: "form", type })}
                  onPaste={() => setStep({ name: "paste" })}
                  onImport={onImport}
                />
              )}
              {step.name === "paste" && <SecretEnvPaste value={envText} onChange={setEnvText} />}
              {step.name === "form" && (
                <SecretForm
                  id={id}
                  type={step.type}
                  fields={step.fields}
                  vaultId={vaultId}
                  vaults={vaults}
                  takenName={takenName}
                  onSubmit={(values) => save(step.type, values)}
                />
              )}
            </m.div>
          </AnimatePresence>
        </AnimatedHeight>
      </div>
    </Dialog>
  );
}
