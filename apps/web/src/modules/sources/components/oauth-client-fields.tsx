import type { WorkspaceService } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Textarea } from "@/components/ui/form/textarea";
import { useT } from "@/lib/i18n";
import { OAUTH_CALLBACK_PATH } from "@/modules/sources/constants/source.constants";
import type { SourceDraft } from "@/modules/sources/schemas/source-draft.schema";

interface OAuthClientFieldsProps {
  draft: SourceDraft;
  workspace?: WorkspaceService;
  hasSecret?: boolean;
  onChange: (draft: SourceDraft) => void;
}

export function OAuthClientFields({ draft, onChange, workspace, hasSecret }: OAuthClientFieldsProps) {
  const t = useT();
  const [open, setOpen] = useState(Boolean(draft.oauthClientId));

  if (!open && !workspace) {
    return (
      <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setOpen(true)}>
        {t("sources.fields.addOAuthClient")}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {workspace && (
        <section className="flex flex-col gap-1.5 rounded-xl bg-muted/60 p-3">
          <h3 className="text-[13px] font-medium">Google Workspace MCP</h3>
          <p className="text-xs text-pretty text-muted-foreground">
            {t("sources.fields.workspaceSetup", {
              services: [workspace.host, workspace.productApi].filter(Boolean).join(", "),
            })}
          </p>
          <p className="text-xs text-pretty text-muted-foreground">{t("sources.fields.workspaceClient")}</p>
        </section>
      )}
      <p className="text-xs text-muted-foreground">
        {t(workspace ? "sources.fields.workspaceRedirect" : "sources.fields.oauthClientHint")}{" "}
        <code className="break-all font-mono">{`${window.location.origin}${OAUTH_CALLBACK_PATH}`}</code>
      </p>
      <Field label="Client ID">
        <Input
          required={Boolean(workspace)}
          value={draft.oauthClientId}
          onChange={(event) => onChange({ ...draft, oauthClientId: event.target.value })}
          autoComplete="off"
        />
      </Field>
      <Field
        label="Client secret"
        hint={t(workspace && !hasSecret ? "sources.fields.workspaceSecret" : "sources.fields.oauthClientSecretHint")}
      >
        <Input
          type="password"
          required={Boolean(workspace && !hasSecret)}
          value={draft.oauthClientSecret}
          onChange={(event) => onChange({ ...draft, oauthClientSecret: event.target.value })}
          autoComplete="off"
        />
      </Field>
      {workspace && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-medium">{t("sources.fields.workspaceScopes")}</p>
          <pre className="max-h-28 overflow-auto rounded-lg bg-muted/60 p-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap">
            {workspace.scopes.join("\n")}
          </pre>
        </div>
      )}
      <Field
        label={workspace ? t("sources.fields.customScopes") : "Scopes"}
        hint={t(workspace ? "sources.fields.workspaceScopesHint" : "sources.fields.oauthClientScopesHint")}
      >
        <Textarea
          value={draft.oauthClientScopes}
          onChange={(event) => onChange({ ...draft, oauthClientScopes: event.target.value })}
          placeholder={workspace?.scopes[0] ?? "https://www.googleapis.com/auth/gmail.readonly"}
          className="min-h-16 font-mono text-xs"
        />
      </Field>
    </div>
  );
}
