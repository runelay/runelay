import type { KnowledgeItem, KnowledgeProposal } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Checkbox } from "@/components/ui/form/checkbox";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Textarea } from "@/components/ui/form/textarea";
import { api, ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { MemoryFolderPicker } from "@/modules/memory/components/memory-folder-picker";
import { createWithFreeSlug, memorySlug } from "@/modules/memory/utils/memory-slug";
import { SkillTemplate } from "@/modules/skills/components/skill-template";
import { useCan } from "@/modules/teams/hooks/use-can";
import { useChange } from "./api";
import { segment } from "./model";
import { Notice } from "./notice";
import { ReviewsLink } from "./reviews-link";

const isNameTaken = (error: unknown) => error instanceof ApiError && error.code === "VERSION_CONFLICT";
const propose = (input: Partial<KnowledgeProposal> & Pick<KnowledgeProposal, "slug">) =>
  api.post<KnowledgeProposal>("/knowledge/proposals", input);

export function ProposalEditor({
  existing,
  item,
  initialBody,
  onSaved,
}: {
  existing?: KnowledgeProposal;
  item?: KnowledgeItem;
  initialBody?: string;
  onSaved?: () => void;
}) {
  const t = useT();
  const memories = useCan("memories.write");
  const skills = useCan("skills.write");
  const create = !existing && !item;
  const folders = useQuery({ ...memoryFoldersQuery, enabled: create });
  const [kind, setKind] = useState<KnowledgeItem["kind"]>(
    existing?.kind ?? item?.kind ?? (memories ? "memory" : "skill"),
  );
  const [title, setTitle] = useState(existing?.title ?? item?.name ?? "");
  const slug =
    item?.slug ?? (memorySlug(title) || t(kind === "skill" ? "skills.add.fallbackSlug" : "memory.create.fallbackSlug"));
  const [body, setBody] = useState(existing?.body ?? initialBody ?? "");
  const [reason, setReason] = useState(existing?.reason ?? "");
  const [folderId, setFolder] = useState<string | null>(item?.folderId ?? null);
  const [compared, setCompared] = useState(false);
  const valid = !!(title.trim() && body.trim() && reason.trim() && (!existing?.stale || (compared && existing.before)));
  const save = useChange(
    () => {
      const fields = { title: title.trim(), body, reason: reason.trim() };
      if (existing)
        return api.post<KnowledgeProposal>(`/knowledge/proposals/${segment(existing.id)}`, {
          action: "edit",
          updatedAt: existing.updatedAt,
          ...fields,
          baseRevision: existing.stale ? existing.before?.revision : undefined,
        });
      const draft = { ...fields, slug, kind, folderId, baseRevision: item?.revision };
      return item ? propose(draft) : createWithFreeSlug(draft, propose, isNameTaken);
    },
    () => onSaved?.(),
  );
  if (save.data && !existing)
    return (
      <div className="grid gap-2" role="status">
        <p>{t(save.data.state === "draft" ? "knowledge.draftReady" : "knowledge.draftPending")}</p>
        <ReviewsLink />
        <Button
          type="button"
          variant="glass"
          onClick={() => {
            save.reset();
            if (create) {
              setBody("");
              setTitle("");
              setReason("");
            }
          }}
        >
          {t(create ? "knowledge.newDraft" : "knowledge.close")}
        </Button>
      </div>
    );
  return (
    <form
      className="grid gap-3 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !save.isPending) save.mutate();
      }}
    >
      <p className="text-muted-foreground">{t("knowledge.proposalHint")}</p>
      {create && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Select<"memory" | "skill">
            value={kind}
            label={t("knowledge.kind")}
            onChange={setKind}
            options={[
              { value: "memory", label: t("knowledge.memory"), disabled: !memories },
              { value: "skill", label: t("knowledge.skill"), disabled: !skills },
            ]}
          />
          {folders.error ? (
            <Notice query={folders} />
          ) : (
            <MemoryFolderPicker folders={folders.data ?? []} value={folderId} onChange={setFolder} />
          )}
        </div>
      )}
      <Field label={t("knowledge.name")}>
        <Input required value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {kind === "skill" && !body && <SkillTemplate onUse={setBody} />}
      <Field label={t("knowledge.body")}>
        <Textarea
          required
          value={body}
          maxLength={100000}
          className="min-h-52 resize-y"
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <Field label={t("knowledge.why")}>
        <Input required value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {existing?.stale && existing.before && (
        <div className="flex items-center gap-2">
          <Checkbox checked={compared} label={t("knowledge.rebase")} onCheckedChange={setCompared} />
          {t("knowledge.rebase")}
        </div>
      )}
      <Button type="submit" className="justify-self-start" loading={save.isPending} disabled={!valid}>
        {t("knowledge.draftSave")}
      </Button>
    </form>
  );
}
