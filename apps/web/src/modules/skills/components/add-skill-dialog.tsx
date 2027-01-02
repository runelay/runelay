import {
  Add01Icon,
  Cancel01Icon,
  File01Icon,
  Link01Icon,
  PencilEdit02Icon,
  Upload04Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  appError,
  type CreateSkillInput,
  createSkillSchema,
  GITHUB_INSTALL_BATCH,
  SKILL_DOCUMENT_LIMIT,
  skillDocumentFilenameSchema,
  type SkillInstallFailure,
  type SkillView,
  type Visibility,
} from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { m, useReducedMotion } from "motion/react";
import { type DragEvent, type FormEvent, useId, useRef, useState } from "react";
import { MobileCreateButton } from "@/components/layout/mobile-create-button";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Dialog } from "@/components/ui/overlay/dialog";
import { ApiError } from "@/lib/api-client";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { knowledgeCounts, useCapabilities } from "@/modules/knowledge/api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { MemoryFolderPicker } from "@/modules/memory/components/memory-folder-picker";
import { MemoryFolderSetting } from "@/modules/memory/components/memory-folder-setting";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { createWithFreeSlug, memorySlug } from "@/modules/memory/utils/memory-slug";
import { ImportLinkButton } from "@/modules/shares/components/import-link-button";
import { ImportLinkDialog } from "@/modules/shares/components/import-link-dialog";
import { readShareLink } from "@/modules/shares/utils/read-share-link";
import {
  createSkill,
  discoverGithubSkills,
  installGithubSkills,
  skillQuery,
  uploadSkill,
} from "@/modules/skills/api/skills.api";
import { SkillAudience } from "@/modules/skills/components/skill-audience";
import { SkillCandidateList } from "@/modules/skills/components/skill-candidate-list";
import { WriteSkillFields } from "@/modules/skills/components/write-skill-fields";

interface AddSkillDialogProps {
  fromList?: boolean;
  defaultFolderId?: string | null;
}

interface RepositoryInstall {
  repository: string;
  paths: string[];
}

const NONE_SELECTED: ReadonlySet<string> = new Set();
const EMPTY_DRAFT = { name: "", description: "", body: "" };
const PANEL_MOTION = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
};

export function AddSkillDialog({ fromList = false, defaultFolderId = null }: AddSkillDialogProps) {
  const Trigger = fromList ? MobileCreateButton : Button;
  const t = useT();
  const formId = useId();
  const linkRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"file" | "link" | "write">("link");
  const [dragging, setDragging] = useState(false);
  const reducedMotion = useReducedMotion();
  const [source, setSource] = useState("");
  const [selected, setSelected] = useState(NONE_SELECTED);
  const [done, setDone] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<Visibility>("shared");
  const [folderId, setFolderId] = useState(defaultFolderId);
  const { data: folders = [] } = useQuery({ ...memoryFoldersQuery, enabled: open });
  const caps = useCapabilities();
  const needsReview = !!caps?.requireReview && visibility === "shared";

  const discover = useMutation({
    mutationFn: discoverGithubSkills,
    onSuccess: (skills) => setSelected(new Set(skills.map(({ path }) => path))),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["skills", "list"] });
    queryClient.invalidateQueries({ queryKey: knowledgeCounts.queryKey });
    queryClient.invalidateQueries({ queryKey: memoryFoldersQuery.queryKey });
  };

  const finish = () => {
    setOpen(false);
    setMode("link");
    setSource("");
    setSelected(NONE_SELECTED);
    setFile(null);
    setDraft(EMPTY_DRAFT);
    setVisibility("shared");
    setFolderId(defaultFolderId);
    discover.reset();
    installMany.reset();
  };

  const added = (skill: SkillView) => {
    queryClient.setQueryData(skillQuery(skill.slug).queryKey, skill);
    refresh();
    toast(t("skills.add.installed", { name: skill.name }));
    finish();
    navigate({ to: "/skills/$slug", params: { slug: skill.slug } });
  };

  const write = useMutation({
    mutationFn: (input: CreateSkillInput) => createWithFreeSlug(input, createSkill),
    onSuccess: added,
  });

  const upload = useMutation({
    mutationFn: async (input: File) => {
      const content = new TextDecoder("utf-8", { fatal: true }).decode(await input.arrayBuffer());
      return uploadSkill({ filename: input.name, content, folderId }, visibility);
    },
    onSuccess: added,
  });

  const installMany = useMutation({
    mutationFn: async ({ repository, paths }: RepositoryInstall) => {
      const installed: string[] = [];
      const failed: SkillInstallFailure[] = [];
      setDone(0);
      for (let start = 0; start < paths.length; start += GITHUB_INSTALL_BATCH) {
        try {
          const outcome = await installGithubSkills({
            source: repository,
            skills: paths.slice(start, start + GITHUB_INSTALL_BATCH),
            visibility,
            folderId,
          });
          installed.push(...outcome.installed);
          failed.push(...outcome.failed);
        } catch (error) {
          if (start === 0) throw error;
          const { code, message } = error instanceof ApiError ? error : appError("INTERNAL");
          failed.push(...paths.slice(start).map((path) => ({ path, code, message })));
          break;
        }
        setDone(Math.min(start + GITHUB_INSTALL_BATCH, paths.length));
      }
      return { installed, failed };
    },
    onSuccess: ({ installed, failed }) => {
      if (installed.length) {
        refresh();
        toast(t.plural("skills.add.installedMany", installed.length));
      }
      const retryable = failed.filter(({ code }) => code !== "ALREADY_EXISTS");
      if (retryable.length || !installed.length) {
        setSelected(new Set(retryable.map(({ path }) => path)));
        return;
      }
      if (failed.length) toast(t.plural("skills.add.skipped", failed.length), "info");
      finish();
      const [slug] = installed;
      if (slug && installed.length === 1) navigate({ to: "/skills/$slug", params: { slug } });
    },
  });

  const installing = upload.isPending || installMany.isPending || write.isPending;
  const busy = discover.isPending || installing;
  const candidates = discover.data ?? [];
  const paths = candidates.map(({ path }) => path).filter((path) => selected.has(path));
  const failed = installMany.data?.failed ?? [];
  const existing = new Set(failed.filter(({ code }) => code === "ALREADY_EXISTS").map(({ path }) => path));
  const failures = new Map(
    failed
      .filter(({ path }) => !existing.has(path))
      .map(({ path, code, message }) => [path, translateError(new ApiError(appError(code, message)))]),
  );
  const shown = dragging ? "file" : mode;
  const written = createSkillSchema.safeParse({
    ...draft,
    slug: memorySlug(draft.name) || t("skills.add.fallbackSlug"),
    visibility,
    folderId,
  });
  const complete = written.success && draft.body.trim() !== "";
  const ready = mode === "write" || (mode === "file" ? file !== null : candidates.length > 0);
  const count = { file: 1, link: paths.length, write: Number(complete) }[mode];
  const installError = { file: upload, link: installMany, write }[mode].error;
  const resetInstall = () => {
    write.reset();
    upload.reset();
    installMany.reset();
  };
  const openShared = (link: string) => {
    setDragging(false);
    setShareLink(link);
  };
  const search = () => {
    if (readShareLink(source)) return openShared(source.trim());
    setSelected(NONE_SELECTED);
    resetInstall();
    discover.mutate(source.trim());
  };
  const chooseFile = (next: File) => {
    if (busy) return;
    const invalid =
      !skillDocumentFilenameSchema.safeParse(next.name).success || !next.size || next.size > SKILL_DOCUMENT_LIMIT;
    setFileError(invalid);
    if (invalid) return;
    setFile(next);
    resetInstall();
  };

  const dragOver = (event: DragEvent) => {
    if (!open || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (!busy) setDragging(true);
  };

  const drop = (event: DragEvent) => {
    setDragging(false);
    if (!open || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    const [next] = event.dataTransfer.files;
    if (!next || busy) return;
    setMode("file");
    chooseFile(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy || (needsReview && ready)) return;
    if (mode === "write") {
      if (written.success && complete) write.mutate(written.data);
    } else if (mode === "file") {
      if (file) upload.mutate(file);
    } else if (paths.length) {
      installMany.mutate({ repository: source.trim(), paths });
    } else if (source.trim() && !discover.data) {
      search();
    }
  };

  const folderField = (
    <MemoryFolderSetting label={t("memory.folders.field")}>
      <MemoryFolderPicker
        folders={folders}
        value={folderId}
        onChange={setFolderId}
        align="end"
        side="top"
        className="h-11 min-w-0 sm:h-9"
      />
    </MemoryFolderSetting>
  );

  if (shareLink !== null)
    return (
      <ImportLinkDialog
        kind="skill"
        open
        initialLink={shareLink}
        folderId={folderId}
        folderField={folderField}
        onOpenChange={(next) => !next && setShareLink(null)}
      />
    );

  return (
    <section
      aria-label={t("skills.add.action")}
      className="contents"
      onDragOver={dragOver}
      onDragLeave={(event) => !event.relatedTarget && setDragging(false)}
      onDrop={drop}
    >
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next && mode === "file" && !file) setMode("link");
          setOpen(next);
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const panel = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
          (linkRef.current ?? panel)?.focus();
        }}
        title={t("skills.add.action")}
        headerAction={fromList && <ImportLinkButton disabled={busy} onClick={() => openShared("")} />}
        description={t(needsReview ? "knowledge.privateOnly" : "skills.add.description")}
        icon={PanelSkillsIcon}
        contentClassName="sm:max-w-[34rem] sm:p-6"
        bodyClassName={cn("sm:-mx-6 sm:px-6", !ready && "sm:-mb-6 sm:pb-6")}
        footer={
          ready && (
            <div className="flex flex-col gap-3">
              {folderField}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <SkillAudience value={visibility} folder={findFolder(folders, folderId)} onChange={setVisibility} />
                <Button
                  type="submit"
                  form={formId}
                  loading={installing}
                  disabled={!count || discover.isPending || needsReview}
                  className="w-full shrink-0 sm:ml-auto sm:w-auto"
                  loadingText={
                    mode === "link" && count > GITHUB_INSTALL_BATCH
                      ? t("skills.add.progress", { done, total: count })
                      : t("skills.add.installing")
                  }
                >
                  {count ? t.plural("skills.add.submit", count) : t("skills.add.action")}
                </Button>
              </div>
            </div>
          )
        }
        overlayClassName="bg-background/65 backdrop-blur-[3px]"
        trigger={
          <Trigger size="sm" aria-label={t("skills.add.action")}>
            <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
            {t("skills.add.action")}
          </Trigger>
        }
      >
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <SegmentedControl
            fullWidth
            label={t("skills.add.method")}
            value={shown}
            onChange={(next) => {
              if (busy || next === mode) return;
              setMode(next);
              setFileError(false);
              resetInstall();
            }}
            options={[
              { value: "link", label: t("skills.add.linkTab"), icon: Link01Icon },
              { value: "file", label: t("skills.add.fileTab"), icon: File01Icon },
              { value: "write", label: t("skills.add.writeTab"), icon: PencilEdit02Icon },
            ]}
          />
          {shown === "write" ? (
            <WriteSkillFields
              draft={draft}
              disabled={busy}
              onChange={(next) => {
                setDraft(next);
                write.reset();
              }}
            />
          ) : shown === "file" ? (
            file ? (
              <div className="flex h-17 items-center gap-3 rounded-xl bg-foreground/[0.04] px-3">
                <GlassTile icon={File01Icon} color="gray" size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{file.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{Math.max(1, Math.ceil(file.size / 1000))} KB</p>
                </div>
                <IconAction
                  type="button"
                  icon={Cancel01Icon}
                  label={t("skills.add.removeFile")}
                  disabled={busy}
                  onClick={() => {
                    setFile(null);
                    setFileError(false);
                    resetInstall();
                  }}
                />
              </div>
            ) : (
              <label
                className={cn(
                  "flex h-17 cursor-pointer items-center gap-3.5 rounded-xl bg-foreground/[0.04] px-4 transition-[background-color,box-shadow] duration-200 hover:bg-foreground/[0.07] focus-within:ring-2 focus-within:ring-ring/30",
                  dragging && "bg-primary/10 ring-2 ring-primary/50",
                )}
              >
                <input
                  type="file"
                  accept=".md,.markdown,.txt"
                  className="sr-only"
                  disabled={busy}
                  onChange={(event) => {
                    const next = event.target.files?.[0];
                    if (next) chooseFile(next);
                    event.target.value = "";
                  }}
                />
                <m.span
                  className="flex shrink-0 text-muted-foreground"
                  animate={{ scale: dragging ? 1.1 : 1, y: dragging ? -2 : 0 }}
                  transition={reducedMotion ? UI_REDUCED_MOTION : UI_SPRING}
                >
                  <HugeiconsIcon icon={Upload04Icon} size={24} strokeWidth={1.8} aria-hidden />
                </m.span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    {t(dragging ? "skills.add.dropNow" : "skills.add.upload")}
                  </span>
                  <span className="text-xs text-muted-foreground">{t("skills.add.uploadHint")}</span>
                </span>
              </label>
            )
          ) : (
            <>
              <div className="flex h-17 items-end gap-2">
                <Field label={t("skills.add.source")} className="min-w-0 flex-1">
                  <Input
                    ref={linkRef}
                    value={source}
                    inputMode="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="off"
                    maxLength={500}
                    placeholder={t("skills.add.sourcePlaceholder")}
                    className={cn(SENSITIVE_CLASS, "h-10 rounded-lg")}
                    disabled={busy}
                    onPaste={(event) => {
                      const pasted = event.clipboardData.getData("text").trim();
                      if (source || !readShareLink(pasted)) return;
                      event.preventDefault();
                      openShared(pasted);
                    }}
                    onChange={(event) => {
                      setSource(event.target.value);
                      setSelected(NONE_SELECTED);
                      discover.reset();
                      resetInstall();
                    }}
                  />
                </Field>
                <Button
                  type="button"
                  size="lg"
                  variant={candidates.length ? "glass" : "default"}
                  className="h-10 px-3 sm:px-4"
                  disabled={!source.trim() || installing}
                  loading={discover.isPending}
                  onClick={search}
                >
                  {t("skills.add.discover")}
                </Button>
              </div>
              {discover.error && (
                <p role="alert" className="text-[13px] text-destructive">
                  {translateError(discover.error)}
                </p>
              )}
              {candidates.length ? (
                <m.div {...PANEL_MOTION} transition={reducedMotion ? UI_REDUCED_MOTION : UI_SPRING}>
                  <SkillCandidateList
                    candidates={candidates}
                    selected={selected}
                    existing={existing}
                    failures={failures}
                    disabled={installing}
                    onChange={setSelected}
                  />
                </m.div>
              ) : discover.data ? (
                <p role="status" className="text-[13px] text-muted-foreground">
                  {t("skills.add.empty")}
                </p>
              ) : null}
            </>
          )}
          {mode === "file" && fileError && (
            <p role="alert" className="text-[13px] text-destructive">
              {t("skills.add.invalidFile")}
            </p>
          )}
          {installError && (
            <p role="alert" className="text-[13px] text-destructive">
              {translateError(installError)}
            </p>
          )}
        </form>
      </Dialog>
    </section>
  );
}
