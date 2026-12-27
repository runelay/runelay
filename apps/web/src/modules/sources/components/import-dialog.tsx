import { File01Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Textarea } from "@/components/ui/form/textarea";
import { Dialog } from "@/components/ui/overlay/dialog";
import { translate, translateError, translatePlural, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { importSources, sourcesQuery } from "@/modules/sources/api/sources.api";
import { readConnectionFile } from "@/modules/sources/utils/read-connection-file";

interface ImportDialogProps {
  open: boolean;
  onImported?: () => void;
  onOpenChange: (open: boolean) => void;
}

export function ImportDialog({ open, onOpenChange, onImported }: ImportDialogProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [config, setConfig] = useState("");

  const [filename, setFilename] = useState("");
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const revision = useRef(0);
  const clear = () => {
    revision.current += 1;
    setFilename("");
    setConfig("");
    setOver(false);
    setReading(false);
  };
  const run = useMutation({
    mutationFn: () => importSources({ config }),
    onSuccess: ({ imported, skipped }) => {
      queryClient.invalidateQueries({ queryKey: sourcesQuery.queryKey });
      queryClient.invalidateQueries({ queryKey: ["catalog"] });
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
      toast(
        imported.length
          ? translatePlural("sources.import.imported", imported.length)
          : translate("sources.import.nothing"),
        imported.length ? "success" : "info",
      );
      for (const { name, reason } of skipped)
        toast(translate("sources.import.skipped", { name, reason }), "info", 6000);
      if (imported.length) onImported?.();
      clear();
      onOpenChange(false);
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  const busy = run.isPending || reading;
  const choose = async (files: FileList | null) => {
    if (!files?.length || run.isPending) return;
    const request = ++revision.current;
    setReading(true);
    const file = await readConnectionFile(files);
    if (request !== revision.current) return;
    setReading(false);
    if (typeof file === "string") return toast(t(file), "error");
    setFilename(file.filename);
    setConfig(file.content);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy && config.trim()) run.mutate();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) clear();
        onOpenChange(next);
      }}
      title={t("sources.import.title")}
      contentClassName="sm:max-w-lg"
    >
      <form onSubmit={submit} className={cn("flex flex-col gap-3", SENSITIVE_CLASS)}>
        <label
          className={cn(
            "relative flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-lg p-3 text-center text-[13px] font-medium transition-colors focus-within:ring-2 focus-within:ring-ring/25",
            over ? "bg-primary/10" : "bg-muted/60 hover:bg-muted",
          )}
        >
          <input
            type="file"
            accept=".toml,.json"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label={t(filename ? "sources.import.replace" : "sources.import.choose")}
            disabled={run.isPending}
            onChange={(event) => {
              void choose(event.currentTarget.files);
              event.currentTarget.value = "";
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              void choose(event.dataTransfer.files);
            }}
          />
          <HugeiconsIcon icon={filename ? File01Icon : Upload04Icon} size={20} strokeWidth={1.6} />
          <span className="max-w-full truncate" aria-live="polite">
            {reading ? t("sources.import.reading") : filename || t("sources.import.choose")}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {t(filename ? "sources.import.replace" : "sources.import.drop")}
          </span>
        </label>
        {filename && (
          <Button type="button" disabled={busy} size="sm" variant="ghost" className="self-end" onClick={clear}>
            {t("sources.import.remove")}
          </Button>
        )}
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{t("sources.import.paths")}</summary>
          <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <span>Claude Code</span>
            <code>~/.claude.json</code>
            <span>Codex</span>
            <code>~/.codex/config.toml</code>
            <span>Grok</span>
            <code>~/.grok/config.toml</code>
            <span>Cursor</span>
            <code>~/.cursor/mcp.json</code>
          </div>
          <p className="mt-2">
            {t("sources.import.local")} <code>runelay migrate</code>
          </p>
        </details>
        <Textarea
          value={config}
          aria-label={t("sources.import.paste")}
          placeholder={t("sources.import.paste")}
          spellCheck={false}
          disabled={busy}
          onChange={(event) => {
            setConfig(event.target.value);
            setFilename("");
          }}
          className="min-h-32 font-mono md:text-xs"
          required
        />
        <p className="text-xs text-pretty text-muted-foreground">{t("sources.import.review")}</p>
        <div className="flex justify-end">
          <Button
            type="submit"
            loading={run.isPending}
            loadingText={t("sources.import.submitting")}
            disabled={busy || !config.trim()}
          >
            {t("sources.import.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
