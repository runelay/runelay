import { type SourceView, workspaceAt, workspaceServers } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Switch } from "@/components/ui/form/switch";
import { Textarea } from "@/components/ui/form/textarea";
import { useT } from "@/lib/i18n";
import { sourceAuthQuery } from "@/modules/sources/api/sources.api";
import { KIND_HINT } from "@/modules/sources/constants/source.constants";
import type { SourceDraft } from "@/modules/sources/schemas/source-draft.schema";
import { hasStoredClient } from "@/modules/sources/utils/source-draft";
import { KindSwitch } from "./kind-switch";
import { OAuthClientFields } from "./oauth-client-fields";

interface SourceConfigFieldsProps {
  draft: SourceDraft;
  onChange: (draft: SourceDraft) => void;
  lockKind?: boolean;
  source?: SourceView;
}

export function SourceConfigFields({ draft, onChange, lockKind = false, source }: SourceConfigFieldsProps) {
  const t = useT();
  const set = (field: keyof SourceDraft) => (value: string) => onChange({ ...draft, [field]: value });
  const [probedUrl, setProbedUrl] = useState(draft.url.trim());
  const [headersOpen, setHeadersOpen] = useState(false);
  const isMcp = draft.kind === "mcp";
  const oauthId = useId();
  const workspace = isMcp ? workspaceAt(draft.url.trim()) : undefined;
  const needsLogin = isMcp && Boolean(workspace || draft.requireOAuth || draft.oauthClientId.trim());
  const { data: detection } = useQuery(
    sourceAuthQuery(isMcp && !needsLogin && draft.url.trim() === probedUrl ? probedUrl : ""),
  );
  const auth = needsLogin ? "oauth" : isMcp && draft.url.trim() === probedUrl ? detection?.auth : undefined;
  const urlHint =
    auth === "oauth" ? t("sources.fields.authOAuth") : auth === "header" ? t("sources.fields.authHeader") : undefined;
  const headersCollapsed = auth === "oauth" && !headersOpen && !draft.headers.trim();

  return (
    <div className="flex flex-col gap-3">
      {!lockKind && <KindSwitch value={draft.kind} onChange={(kind) => onChange({ ...draft, kind })} />}
      {!lockKind && <p className="text-xs text-muted-foreground">{t(KIND_HINT[draft.kind])}</p>}

      {isMcp && !lockKind && (
        <Select
          label="Google Workspace MCP"
          variant="ghost"
          className="self-start"
          value={workspace ? "https://" + workspace.host + "/mcp/v1" : ""}
          options={workspaceServers}
          placeholder="Google Workspace MCP"
          onChange={(url) =>
            onChange({
              ...draft,
              url,
              headers: "",
              oauthClientScopes: "",
              oauthClientId: workspace ? draft.oauthClientId : "",
              oauthClientSecret: workspace ? draft.oauthClientSecret : "",
            })
          }
        />
      )}

      {draft.kind === "mcp" && (
        <Field label="URL" hint={urlHint}>
          <Input
            value={draft.url}
            onChange={(event) => onChange({ ...draft, url: event.target.value, oauthClientSecret: "" })}
            onBlur={(event) => setProbedUrl(event.target.value.trim())}
            placeholder="https://mcp.linear.app/mcp"
            required
          />
        </Field>
      )}

      {draft.kind === "stdio" && (
        <Field label={t("sources.fields.command")}>
          <Input
            value={draft.command}
            onChange={(event) => set("command")(event.target.value)}
            placeholder="npx -y @modelcontextprotocol/server-everything"
            required
          />
        </Field>
      )}

      {draft.kind === "openapi" && (
        <Field label="Spec">
          <Input
            value={draft.spec}
            onChange={(event) => set("spec")(event.target.value)}
            placeholder={t("sources.fields.specPlaceholder")}
            required
          />
        </Field>
      )}

      {draft.kind === "openapi" && (
        <Field label="Base URL" hint={t("sources.fields.baseUrlHint")}>
          <Input value={draft.baseUrl} onChange={(event) => set("baseUrl")(event.target.value)} />
        </Field>
      )}

      {draft.kind === "openapi" &&
        Object.entries(draft.query).map(([key, value]) => (
          <Field key={key} label={`Query: ${key}`}>
            <Input
              value={value}
              onChange={(event) => onChange({ ...draft, query: { ...draft.query, [key]: event.target.value } })}
              autoComplete="off"
            />
          </Field>
        ))}

      {draft.kind === "stdio" ? (
        <Field label={t("sources.fields.env")} hint={t("sources.fields.envHint")}>
          <Textarea
            value={draft.env}
            onChange={(event) => set("env")(event.target.value)}
            className="min-h-20 font-mono text-xs"
          />
        </Field>
      ) : headersCollapsed ? (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setHeadersOpen(true)}>
          {t("sources.fields.addHeaders")}
        </Button>
      ) : (
        <Field label="Headers" hint={t("sources.fields.headersHint")}>
          <Textarea
            value={draft.headers}
            onChange={(event) => set("headers")(event.target.value)}
            placeholder="Authorization: Bearer sk-..."
            className="min-h-20 font-mono text-xs"
          />
        </Field>
      )}

      {isMcp && !workspace && (
        <div className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
          <label htmlFor={oauthId} className="flex flex-1 cursor-pointer flex-col gap-0.5">
            <span className="text-[13px] font-medium">{t("sources.fields.requireOAuth")}</span>
            <span className="text-xs text-pretty text-muted-foreground">{t("sources.fields.requireOAuthHint")}</span>
          </label>
          <Switch
            id={oauthId}
            checked={draft.requireOAuth ?? false}
            onCheckedChange={(requireOAuth) => onChange({ ...draft, requireOAuth })}
          />
        </div>
      )}
      {isMcp && auth !== "header" && (
        <AnimatedHeight>
          <OAuthClientFields
            draft={draft}
            onChange={onChange}
            workspace={workspace}
            hasSecret={hasStoredClient(draft, source)}
          />
        </AnimatedHeight>
      )}
    </div>
  );
}
