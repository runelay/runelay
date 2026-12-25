import {
  type CreateMemoryInput,
  createMemorySchema,
  type MemoryFolderView,
  type MemoryType,
  type Visibility,
} from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Textarea } from "@/components/ui/form/textarea";
import { Dialog } from "@/components/ui/overlay/dialog";
import { translate, translateError, translateMessage, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { createMemory } from "@/modules/memory/api/memories.api";
import { MEMORY_TYPE_OPTIONS } from "@/modules/memory/constants/memory.constants";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";
import { createWithFreeSlug, isSlugTaken, memorySlug } from "@/modules/memory/utils/memory-slug";
import { VisibilityControl } from "@/modules/teams/components/visibility-control";
import { MemoryFolderPicker } from "./memory-folder-picker";
import { MemorySlugLine } from "./memory-slug-line";

interface CreateMemoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: MemoryFolderView[];
  defaultFolderId?: string | null;
}

const EMPTY_DRAFT = {
  name: "",
  description: "",
  type: "project" as MemoryType,
  visibility: "shared" as Visibility,
  folderId: null as string | null,
  body: "",
};

export function CreateMemoryDialog({ open, onOpenChange, folders, defaultFolderId = null }: CreateMemoryDialogProps) {
  const t = useT();
  const navigate = useNavigate();
  const storeMemory = useMemoryCache();
  const initialDraft = { ...EMPTY_DRAFT, folderId: defaultFolderId };
  const [draft, setDraft] = useState(initialDraft);
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const slug = customSlug ?? (memorySlug(draft.name) || t("memory.create.fallbackSlug"));
  const parsed = createMemorySchema.safeParse({ ...draft, slug });
  const issueFor = (field: keyof typeof EMPTY_DRAFT) => {
    const message =
      submitted && !parsed.success ? parsed.error.issues.find((issue) => issue.path[0] === field)?.message : undefined;
    return message && translateMessage(message);
  };
  const typeOptions = MEMORY_TYPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));
  const set = (field: keyof typeof EMPTY_DRAFT) => (value: string) => setDraft({ ...draft, [field]: value });

  const close = (next: boolean) => {
    onOpenChange(next);
    if (next) return;
    setDraft(initialDraft);
    setCustomSlug(null);
    create.reset();
    setSubmitted(false);
  };

  const create = useMutation({
    mutationFn: ({ input, custom }: { input: CreateMemoryInput; custom: boolean }) =>
      custom ? createMemory(input) : createWithFreeSlug(input, createMemory),
    onSuccess: (memory) => {
      storeMemory(memory);
      toast(translate("memory.create.created", { name: memory.name }));
      close(false);
      navigate({ to: "/memory/$slug", params: { slug: memory.slug } });
    },
    onError: (error, { custom }) => {
      if (!custom || !isSlugTaken(error)) toast(translateError(error), "error");
    },
  });

  const slugTaken =
    customSlug !== null &&
    create.variables?.custom &&
    create.variables.input.slug === customSlug &&
    isSlugTaken(create.error);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (parsed.success) create.mutate({ input: parsed.data, custom: customSlug !== null });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t("memory.create.title")}
      description={t("memory.create.description")}
      contentClassName="sm:max-w-xl"
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Field label={t("memory.fields.name")} error={issueFor("name")}>
            <Input value={draft.name} onChange={(event) => set("name")(event.target.value)} autoFocus />
          </Field>
          <MemorySlugLine
            slug={slug}
            named={Boolean(draft.name.trim() || customSlug)}
            error={slugTaken ? t("memory.create.slugTaken") : undefined}
            onChange={setCustomSlug}
          />
        </div>
        <Field
          label={t("memory.fields.description")}
          hint={t("memory.fields.descriptionHint")}
          error={issueFor("description")}
        >
          <Input value={draft.description} onChange={(event) => set("description")(event.target.value)} />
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
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("teams.visibility.label")}</span>
            <VisibilityControl value={draft.visibility} onChange={(visibility) => setDraft({ ...draft, visibility })} />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("memory.folders.field")}</span>
            <MemoryFolderPicker
              folders={folders}
              value={draft.folderId}
              onChange={(folderId) => setDraft({ ...draft, folderId })}
              className="w-fit"
            />
          </div>
        </div>
        <Field label={t("memory.fields.body")} error={issueFor("body")}>
          <Textarea
            value={draft.body}
            onChange={(event) => set("body")(event.target.value)}
            className="min-h-40 font-mono text-[12px]"
            placeholder={t("memory.fields.bodyPlaceholder")}
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" loading={create.isPending} loadingText={t("memory.create.submitting")}>
            {t("memory.create.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
