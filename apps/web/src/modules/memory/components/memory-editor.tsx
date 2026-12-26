import { type MemoryView, updateMemorySchema } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Textarea } from "@/components/ui/form/textarea";
import { translate, translateError, translateMessage, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { useDraftGuard } from "@/modules/drafts/hooks/use-draft-guard";
import { updateMemory } from "@/modules/memory/api/memories.api";
import { MEMORY_TYPE_OPTIONS } from "@/modules/memory/constants/memory.constants";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryDraftDialog } from "./memory-draft-dialog";
import { MemoryFolderRow } from "./memory-folder-row";
import { MemoryPinSwitch } from "./memory-pin-switch";
import { MemoryVisibilityRow } from "./memory-visibility-row";

interface MemoryEditorProps {
  memory: MemoryView;
}

const contentOf = ({ name, description, type, body }: MemoryView) => ({ name, description, type, body });

type MemoryContent = ReturnType<typeof contentOf>;

export function MemoryEditor({ memory }: MemoryEditorProps) {
  const t = useT();
  const storeMemory = useMemoryCache();
  const canPin = useCan("memories.pin");
  const [edits, setEdits] = useState<MemoryContent | null>(null);
  const draft = edits ?? contentOf(memory);
  const parsed = updateMemorySchema.safeParse(draft);
  const dirty =
    draft.name !== memory.name ||
    draft.description !== memory.description ||
    draft.type !== memory.type ||
    draft.body !== memory.body;
  if (edits && !dirty) setEdits(null);
  const issueFor = (field: string) => {
    const message = parsed.success ? undefined : parsed.error.issues.find((issue) => issue.path[0] === field)?.message;
    return message && translateMessage(message);
  };
  const typeOptions = MEMORY_TYPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));

  const save = useMutation({
    mutationFn: (content: MemoryContent) => updateMemory(memory.slug, content),
    onSuccess: (updated, content) => {
      storeMemory(updated);
      setEdits((current) => (current === content ? null : current));
      toast(translate("memory.editor.saved"));
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  const discard = () => setEdits((current) => (current === edits ? null : current));
  const guard = useDraftGuard(dirty ? edits : null, discard);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (parsed.success && dirty && !save.isPending) save.mutate(draft);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl bg-card p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("memory.fields.name")} error={issueFor("name")}>
          <Input value={draft.name} onChange={(event) => setEdits({ ...draft, name: event.target.value })} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">{t("memory.fields.type")}</span>
          <Select
            label={t("memory.fields.type")}
            options={typeOptions}
            value={draft.type}
            onChange={(type) => setEdits({ ...draft, type })}
          />
        </div>
      </div>
      <Field label={t("memory.fields.description")} error={issueFor("description")}>
        <Input
          value={draft.description}
          onChange={(event) => setEdits({ ...draft, description: event.target.value })}
        />
      </Field>
      <div className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-muted/50 px-3 py-2">
        {canPin && <MemoryPinSwitch memory={memory} />}
        <MemoryFolderRow memory={memory} />
        <MemoryVisibilityRow memory={memory} />
      </div>
      <Field label={t("memory.fields.body")} error={issueFor("body")}>
        <Textarea
          value={draft.body}
          onChange={(event) => setEdits({ ...draft, body: event.target.value })}
          className="min-h-[45dvh] font-mono text-[12px] leading-relaxed"
        />
      </Field>
      <div className="flex items-center justify-end gap-2">
        {dirty && (
          <Button type="button" variant="glass" onClick={discard}>
            {t("memory.editor.discard")}
          </Button>
        )}
        <Button
          type="submit"
          loading={save.isPending}
          loadingText={t("memory.editor.saving")}
          disabled={!dirty || !parsed.success}
        >
          {t("memory.editor.save")}
        </Button>
      </div>
      <MemoryDraftDialog guard={guard} />
    </form>
  );
}
