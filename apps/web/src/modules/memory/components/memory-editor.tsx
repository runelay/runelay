import { type MemoryView, updateMemorySchema } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Textarea } from "@/components/ui/form/textarea";
import { ApiError } from "@/lib/api-client";
import { translate, translateError, translateMessage, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { useDraftGuard } from "@/modules/drafts/hooks/use-draft-guard";
import { memoryQuery, updateMemory } from "@/modules/memory/api/memories.api";
import { MEMORY_TYPE_OPTIONS } from "@/modules/memory/constants/memory.constants";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";
import { MemoryDraftDialog } from "./memory-draft-dialog";

type Draft = Pick<MemoryView, "name" | "description" | "type" | "body">;

const content = ({ name, description, type, body }: Draft): Draft => ({ name, description, type, body });

const sameContent = (left: Draft, right: Draft) =>
  left.name === right.name &&
  left.description === right.description &&
  left.type === right.type &&
  left.body === right.body;

interface MemoryEditorProps {
  memory: MemoryView;
  onClose: () => void;
}

export function MemoryEditor({ memory, onClose }: MemoryEditorProps) {
  const t = useT();
  const storeMemory = useMemoryCache();
  const queryClient = useQueryClient();
  const [edit, setEdit] = useState<{ base: Draft; draft: Draft } | null>(null);
  const draft = edit?.draft ?? content(memory);
  const setDraft = (next: Draft) => {
    const base = edit?.base ?? content(memory);
    latest.current = next;
    setEdit(sameContent(next, memory) ? null : { base, draft: next });
  };
  const latest = useRef(draft);
  const parsed = updateMemorySchema.safeParse(draft);
  const dirty = !sameContent(draft, memory);
  const conflict = edit && dirty && !sameContent(edit.base, memory);
  const issueFor = (field: string) => {
    const message = parsed.success ? undefined : parsed.error.issues.find((issue) => issue.path[0] === field)?.message;
    return message && translateMessage(message);
  };
  const typeOptions = MEMORY_TYPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));

  const save = useMutation({
    mutationFn: (pending: { draft: Draft; expectedUpdatedAt: string }) =>
      updateMemory(memory.slug, { ...pending.draft, expectedUpdatedAt: pending.expectedUpdatedAt }),
    onSuccess: (updated, pending) => {
      storeMemory(updated);
      if (latest.current === pending.draft) onClose();
      else setEdit((current) => current && { ...current, base: content(updated) });
      toast(translate("memory.editor.saved"));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "VERSION_CONFLICT") {
        void queryClient.invalidateQueries({ queryKey: memoryQuery(memory.slug).queryKey });
        toast(t("memory.editor.conflict"), "error");
      } else {
        toast(translateError(error), "error");
      }
    },
  });

  const guard = useDraftGuard(dirty ? draft : null, () => setEdit((current) => (current === edit ? null : current)));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (parsed.success && dirty && !conflict && !save.isPending)
      save.mutate({ draft, expectedUpdatedAt: memory.updatedAt });
  };

  return (
    <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("memory.fields.name")} error={issueFor("name")}>
          <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">{t("memory.fields.type")}</span>
          <Select
            label={t("memory.fields.type")}
            options={typeOptions}
            value={draft.type}
            onChange={(type) => setDraft({ ...draft, type })}
          />
        </div>
      </div>
      <Field label={t("memory.fields.description")} error={issueFor("description")}>
        <Input
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
      </Field>
      <Field label={t("memory.fields.body")} error={issueFor("body")}>
        <Textarea
          value={draft.body}
          onChange={(event) => setDraft({ ...draft, body: event.target.value })}
          className="min-h-[45dvh] font-mono leading-relaxed md:text-[12px]"
        />
      </Field>
      {conflict && (
        <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-3 text-[13px]" role="status">
          <p className="font-medium">{t("memory.editor.conflict")}</p>
          <div className="max-h-56 overflow-auto break-words">
            <p className="font-medium">
              {memory.name} · {t(`memory.types.${memory.type}`)}
            </p>
            {memory.description && <p className="text-muted-foreground">{memory.description}</p>}
            <p className="mt-2 whitespace-pre-wrap">{memory.body}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="glass" onClick={() => setEdit(null)}>
              {t("memory.editor.useLatest")}
            </Button>
            <Button type="button" variant="glass" onClick={() => setEdit({ base: content(memory), draft })}>
              {t("memory.editor.keepDraft")}
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="glass" disabled={save.isPending} onClick={() => guard.ask(dirty, onClose)}>
          {t("memory.editor.discard")}
        </Button>
        <Button
          type="submit"
          loading={save.isPending}
          loadingText={t("memory.editor.saving")}
          disabled={!dirty || !parsed.success || !!conflict}
        >
          {t("memory.editor.save")}
        </Button>
      </div>
      <MemoryDraftDialog guard={guard} />
    </form>
  );
}
