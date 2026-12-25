import type { SecretType, SecretVaultView, SecretView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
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

  const heading = {
    type: { title: t("secrets.create.typeTitle"), description: t("secrets.create.typeDescription") },
    paste: { title: t("secrets.create.pasteTitle"), description: t("secrets.create.pasteDescription") },
    form: {
      title: t("secrets.form.createTitle", { type: step.name === "form" ? t(`secrets.types.${step.type}`) : "" }),
      description: t("secrets.form.createDescription"),
    },
  }[step.name];

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={heading.title}
      description={heading.description}
      contentClassName="sm:max-w-lg"
      footer={
        step.name === "type" ? undefined : (
          <div className="flex justify-between gap-2 pt-1">
            <Button variant="glass" onClick={back} disabled={create.isPending} className="h-11 sm:h-8">
              {t("secrets.create.back")}
            </Button>
            {step.name === "form" ? (
              <Button key="save" type="submit" form={id} loading={create.isPending} className="h-11 sm:h-8">
                {t("secrets.form.submit")}
              </Button>
            ) : (
              <Button key="next" onClick={readEnv} disabled={!parseEnv(envText).fields.length} className="h-11 sm:h-8">
                {t("secrets.create.next")}
              </Button>
            )}
          </div>
        )
      }
    >
      <div className="-mx-1 -mt-1">
        <AnimatedHeight>
          <AnimatePresence initial={false} mode="wait">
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
