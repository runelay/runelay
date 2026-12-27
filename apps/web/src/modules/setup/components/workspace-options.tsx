import {
  ArrowDown01Icon,
  BookOpen01Icon,
  ComputerIcon,
  FileImportIcon,
  InboxIcon,
  SparklesIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { memoriesQuery } from "@/modules/memory/api/memories.api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { CreateMemoryDialog } from "@/modules/memory/components/create-memory-dialog";
import { StartupCard } from "@/modules/settings/components/startup-card";
import type { useSetupProgress } from "@/modules/setup/hooks/use-setup-progress";
import { addSetupMark, useSetupMarks } from "@/modules/setup/stores/setup-marks.store";
import { skillsQuery } from "@/modules/skills/api/skills.api";
import { AddSkillDialog } from "@/modules/skills/components/add-skill-dialog";
import { ImportDialog } from "@/modules/sources/components/import-dialog";
import { useCan } from "@/modules/teams/hooks/use-can";
import { SetupAccounts } from "./setup-accounts";

interface Option {
  id: "desktop" | "import" | "accounts" | "skills" | "memories";
  title: string;
  icon: IconSvgElement;
  content: ReactNode;
  done: boolean;
}

export function WorkspaceOptions({ progress }: { progress: ReturnType<typeof useSetupProgress> }) {
  const t = useT();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [expanded, setExpanded] = useState<Option["id"] | null>(null);
  const [dialog, setDialog] = useState<"import" | "memories" | null>(null);
  const { scope, steps, reloginCount, isDone, sourceReady } = progress;
  const marks = useSetupMarks(scope);
  const canImport = useCan("connections.create");
  const canWriteSkills = useCan("skills.write");
  const canWriteMemories = useCan("memories.write");
  const { data: memories, isLoading: loadingMemories } = useInfiniteQuery({
    ...memoriesQuery({ query: "" }),
    enabled: canWriteMemories,
  });
  const { data: skills, isLoading: loadingSkills } = useInfiniteQuery({ ...skillsQuery(""), enabled: canWriteSkills });
  const { data: folders } = useQuery({ ...memoryFoldersQuery, enabled: dialog === "memories" });
  const skip = (id: Option["id"]) => {
    addSetupMark(scope, id);
    setExpanded(null);
  };
  const items: Option[] = [];
  const bridge = window.runelayDesktop;
  if (bridge && steps.some((step) => step.id === "desktop"))
    items.push({
      id: "desktop",
      icon: ComputerIcon,
      title: t("setup.steps.desktop.title"),
      done: isDone("desktop"),
      content: <StartupCard bridge={bridge} />,
    });
  if (canImport)
    items.push({
      id: "import",
      icon: FileImportIcon,
      title: t("setup.guide.import"),
      done: marks.includes("imported"),
      content: (
        <Button variant="glass" size="sm" onClick={() => setDialog("import")}>
          {t("setup.guide.importFile")}
        </Button>
      ),
    });
  if (!progress.dismissedAll)
    items.push({
      id: "accounts",
      icon: InboxIcon,
      title: t("setup.steps.accounts.title"),
      done: sourceReady && !reloginCount,
      content: (
        <SetupAccounts
          reloginCount={reloginCount}
          ready={sourceReady}
          done={isDone("accounts")}
          onSkip={() => {
            if (reloginCount) {
              progress.dismissAll();
              setExpanded(null);
            } else skip("accounts");
          }}
        />
      ),
    });
  if (canWriteSkills)
    items.push({
      id: "skills",
      icon: SparklesIcon,
      title: t("setup.guide.skill"),
      done: (skills?.pages[0]?.total ?? 0) > 0,
      content: <AddSkillDialog />,
    });
  if (canWriteMemories)
    items.push({
      id: "memories",
      icon: BookOpen01Icon,
      title: t("setup.guide.memory"),
      done: (memories?.pages[0]?.total ?? 0) > 0,
      content: (
        <Button size="sm" variant="glass" onClick={() => setDialog("memories")}>
          {t("memory.page.create")}
        </Button>
      ),
    });
  const skipped = (item: Option) => !item.done && marks.includes(item.id);
  const remaining = items.filter((item) => !item.done && !skipped(item));
  const count = items.length - remaining.length;
  const finished = marks.includes("completed") || !remaining.length;
  const finish = () => {
    if (!finished) addSetupMark(scope, "completed", ...remaining.map((item) => item.id));
    void navigate({ to: "/overview", replace: true });
  };
  return (
    <section className="flex flex-col gap-2">
      {items.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{t("setup.guide.optional")}</h2>
            <span className="flex items-center gap-3 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              <span className="hidden h-1 w-16 overflow-hidden rounded-full bg-foreground/10 @sm:block" aria-hidden>
                <m.span
                  className="block size-full origin-left bg-foreground"
                  animate={{ scaleX: count / items.length }}
                  transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
                />
              </span>
              {t("setup.guide.count", { done: count, total: items.length })}
            </span>
          </div>
          <ul className="rounded-xl bg-panel p-1.5">
            {items.map((item) => {
              const open = expanded === item.id;
              const deferred = skipped(item);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/25"
                    onClick={() => setExpanded(open ? null : item.id)}
                  >
                    <HugeiconsIcon
                      icon={item.done && !deferred ? Tick02Icon : item.icon}
                      size={17}
                      strokeWidth={1.7}
                      className={item.done && !deferred ? "text-success" : "text-muted-foreground"}
                    />
                    <span className="flex-1">{item.title}</span>
                    {deferred && <span className="text-xs text-muted-foreground">{t("setup.guide.laterLabel")}</span>}
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={14}
                      className={cn("text-muted-foreground transition-transform", open && "rotate-180")}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <m.div
                        className="overflow-hidden"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
                      >
                        <div className="flex flex-wrap items-center gap-2 px-3 pt-1 pb-4 @sm:pl-10">
                          {item.content}
                          {item.id !== "accounts" && !item.done && !deferred && (
                            <Button size="sm" variant="ghost" onClick={() => skip(item.id)}>
                              {t("setup.skip")}
                            </Button>
                          )}
                        </div>
                      </m.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {progress.loaded && !loadingMemories && !loadingSkills && (
        <Button
          variant={finished ? "ghost" : "default"}
          className="mt-2 min-h-10 w-1/2 min-w-fit self-center"
          onClick={finish}
        >
          {t(finished ? "setup.done.overview" : "setup.guide.finish")}
        </Button>
      )}
      {canImport && (
        <ImportDialog
          open={dialog === "import"}
          onOpenChange={(open) => setDialog(open ? "import" : null)}
          onImported={() => addSetupMark(scope, "imported")}
        />
      )}
      {canWriteMemories && dialog === "memories" && (
        <CreateMemoryDialog open folders={folders ?? []} onOpenChange={(open) => setDialog(open ? "memories" : null)} />
      )}
    </section>
  );
}
