import type { GoogleConfig, SourceConfig, SourceView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { translate, translateError, translateMessage, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { sourcesQuery, updateSource } from "@/modules/sources/api/sources.api";
import { STATUS_LABEL } from "@/modules/sources/constants/source.constants";
import { sourceDraftSchema } from "@/modules/sources/schemas/source-draft.schema";
import { draftFromSource, oauthClientChange } from "@/modules/sources/utils/source-draft";
import { SourceConfigFields } from "./source-config-fields";

interface SourceEditorProps {
  source: SourceView;
  config: Exclude<SourceConfig, GoogleConfig>;
}

export function SourceEditor({ source, config }: SourceEditorProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => draftFromSource(source, config));
  const [submitted, setSubmitted] = useState(false);
  const parsed = sourceDraftSchema.safeParse(draft);

  const save = useMutation({
    mutationFn: () =>
      updateSource(source.name, {
        config: parsed.data,
        requireOAuth:
          draft.kind === "mcp" && draft.requireOAuth !== (source.requireOAuth ?? false)
            ? draft.requireOAuth
            : undefined,
        oauthClient: oauthClientChange(draft, source),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["sources", source.name], updated);
      queryClient.invalidateQueries({ queryKey: sourcesQuery.queryKey });
      setDraft((current) => ({ ...current, oauthClientSecret: "" }));
      toast(
        translate("sources.editor.saved", {
          name: source.name,
          status: translate(STATUS_LABEL[updated.status]).toLowerCase(),
        }),
        updated.status === "ok" ? "success" : "info",
      );
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (parsed.success) save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl bg-card p-4 sm:p-5">
      <SourceConfigFields draft={draft} onChange={setDraft} source={source} lockKind />
      {submitted && !parsed.success && (
        <p className="text-xs text-destructive">{translateMessage(parsed.error.issues[0]?.message ?? "")}</p>
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending} loadingText={t("sources.editor.submitting")}>
          {t("sources.editor.submit")}
        </Button>
      </div>
    </form>
  );
}
