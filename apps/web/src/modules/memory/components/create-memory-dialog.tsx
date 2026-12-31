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
import { useDraftGuard } from "@/modules/drafts/hooks/use-draft-guard";
import { useCapabilities } from "@/modules/knowledge/api";
import { createMemory } from "@/modules/memory/api/memories.api";
import { MEMORY_TYPE_OPTIONS } from "@/modules/memory/constants/memory.constants";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";
import { createWithFreeSlug, isSlugTaken, memorySlug } from "@/modules/memory/utils/memory-slug";
import { ImportLinkButton } from "@/modules/shares/components/import-link-button";
import { ImportLinkDialog } from "@/modules/shares/components/import-link-dialog";
import { VisibilityControl } from "@/modules/teams/components/visibility-control";
import { MemoryDraftDialog } from "./memory-draft-dialog";
import { MemoryFolderPicker } from "./memory-folder-picker";
import { MemorySlugLine } from "./memory-slug-line";

interface CreateMemoryDialogProps {
  allowImport?: boolean;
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

export function CreateMemoryDialog({
  allowImport = false,
  open,
  onOpenChange,
  folders,
  defaultFolderId = null,
}: CreateMemoryDialogProps) {
  const t = useT();
  const caps = useCapabilities();
  const navigate = useNavigate();
  const storeMemory = useMemoryCache();
  const initialDraft = { ...EMPTY_DRAFT, folderId: defaultFolderId };
  const [importing, setImporting] = useState(false);
  const [draft, setDraft] = useState(initialDraft);
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const needsReview = !!caps?.requireReview && draft.visibility === "shared";
  const slug = customSlug ?? (memorySlug(draft.name) || t("memory.create.fallbackSlug"));
  const parsed = createMemorySchema.safeParse({ ...draft, slug });
  const issueFor = (field: keyof typeof EMPTY_DRAFT) => {
    const message =
      submitted && !parsed.success ? parsed.error.issues.find((issue) => issue.path[0] === field)?.message : undefined;
    return message && translateMessage(message);
  };
  const typeOptions = MEMORY_TYPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));
  const edit = (change: Partial<typeof EMPTY_DRAFT>) => {
    if (!create.isPending) setDraft((current) => ({ ...current, ...change }));
  };
  const editSlug = (next: string | null) => {
    if (!create.isPending) setCustomSlug(next);
  };

  const written = Boolean(draft.name || draft.description || draft.body || customSlug);

  const close = () => {
    onOpenChange(false);
    setImporting(false);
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
    },
    onError: (error, { custom }) => {
      if (!custom || !isSlugTaken(error)) toast(translateError(error), "error");
    },
  });
  const guard = useDraftGuard(open && written ? draft : null, close);

  const slugTaken =
    customSlug !== null &&
    create.variables?.custom &&
    create.variables.input.slug === customSlug &&
    isSlugTaken(create.error);

  const changeOpen = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (!create.isPending) guard.ask(written, close);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!parsed.success || needsReview || create.isPending) return;
    create.mutate(
      { input: parsed.data, custom: customSlug !== null },
      {
        onSuccess: ({ slug: created }) => {
          close();
          navigate({ to: "/memory/$slug", params: { slug: created }, ignoreBlocker: true });
        },
      },
    );
  };

  if (importing && (!allowImport || !open)) setImporting(false);
  if (open && allowImport && importing) {
    return (
      <>
        <ImportLinkDialog kind="memory" open onOpenChange={setImporting} />
        <MemoryDraftDialog guard={guard} />
      </>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      title={t("memory.create.title")}
      headerAction={allowImport && <ImportLinkButton disabled={create.isPending} onClick={() => setImporting(true)} />}
      description={t(needsReview ? "knowledge.privateOnly" : `memory.create.reach.${draft.visibility}`)}
      contentClassName="sm:max-w-xl"
    >
      <form onSubmit={submit}>
        <fieldset disabled={create.isPending} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Field label={t("memory.fields.name")} error={issueFor("name")}>
              <Input value={draft.name} onChange={(event) => edit({ name: event.target.value })} autoFocus />
            </Field>
            <MemorySlugLine
              slug={slug}
              named={Boolean(draft.name.trim() || customSlug)}
              error={slugTaken ? t("memory.create.slugTaken") : undefined}
              onChange={editSlug}
            />
          </div>
          <Field
            label={t("memory.fields.description")}
            hint={t("memory.fields.descriptionHint")}
            error={issueFor("description")}
          >
            <Input value={draft.description} onChange={(event) => edit({ description: event.target.value })} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("memory.fields.type")}</span>
            <Select
              label={t("memory.fields.type")}
              options={typeOptions}
              value={draft.type}
              onChange={(type) => edit({ type })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t("teams.visibility.label")}</span>
              <VisibilityControl value={draft.visibility} onChange={(visibility) => edit({ visibility })} />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t("memory.folders.field")}</span>
              <MemoryFolderPicker
                folders={folders}
                value={draft.folderId}
                onChange={(folderId) => edit({ folderId })}
                className="w-fit"
              />
            </div>
          </div>
          <Field label={t("memory.fields.body")} error={issueFor("body")}>
            <Textarea
              value={draft.body}
              onChange={(event) => edit({ body: event.target.value })}
              className="min-h-40 font-mono text-[12px]"
              placeholder={t("memory.fields.bodyPlaceholder")}
            />
          </Field>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={needsReview}
              loading={create.isPending}
              loadingText={t("memory.create.submitting")}
            >
              {t("memory.create.submit")}
            </Button>
          </div>
        </fieldset>
      </form>
      <MemoryDraftDialog guard={guard} />
    </Dialog>
  );
}
