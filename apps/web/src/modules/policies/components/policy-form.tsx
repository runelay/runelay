import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  createPolicySchema,
  POLICY_ACTIONS,
  POLICY_CONDITIONS_MAX,
  POLICY_WILDCARD,
  type PolicyAction,
  type PolicyView,
} from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Switch } from "@/components/ui/form/switch";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { createPolicy, policiesQuery, sourceToolsQuery, updatePolicy } from "@/modules/policies/api/policies.api";
import { signedInSourcesQuery } from "@/modules/sources/api/sources.api";
import { usePermissions } from "@/modules/teams/hooks/use-can";
import { type ConditionDraft, ConditionRow } from "./condition-row";
import { formatConditionValue, parseConditionValue } from "./condition-value";
import { PolicyMembers } from "./policy-members";

interface PolicyFormProps {
  policy?: PolicyView;
  onDone: () => void;
}

const draftsOf = (policy?: PolicyView): ConditionDraft[] =>
  (policy?.conditions ?? []).map((condition) => ({
    key: crypto.randomUUID(),
    path: condition.path,
    op: condition.op,
    value: formatConditionValue(condition.value),
  }));

export function PolicyForm({ policy, onDone }: PolicyFormProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const toolListId = useId();
  const [name, setName] = useState(policy?.name ?? "");
  const [source, setSource] = useState(policy?.source ?? POLICY_WILDCARD);
  const [tool, setTool] = useState(policy?.tool ?? POLICY_WILDCARD);
  const [action, setAction] = useState<PolicyAction>(policy?.action ?? "approve");
  const [enabled, setEnabled] = useState(policy?.enabled ?? true);
  const permissions = usePermissions();
  const editableMembers =
    permissions.includes("policies.manage") && permissions.includes("members.manage") && policy?.memberIds !== null;
  const [memberIds, setMemberIds] = useState<string[]>();
  const [conditions, setConditions] = useState(() => draftsOf(policy));
  const { data: sources = [] } = useQuery(signedInSourcesQuery);
  const { data: tools = [] } = useQuery(sourceToolsQuery(source));

  const input = {
    ...(memberIds !== undefined && { memberIds }),
    name: name.trim(),
    source: source.trim(),
    tool: tool.trim(),
    action,
    enabled,
    conditions: conditions.map(({ path, op, value }) => ({
      path: path.trim(),
      op,
      ...(op === "exists" ? {} : { value: parseConditionValue(value) }),
    })),
  };
  const valid = (editableMembers || memberIds === undefined) && createPolicySchema.safeParse(input).success;

  const sourceOptions = [
    { value: POLICY_WILDCARD, label: t("policies.form.anySource") },
    ...[...new Set([...sources.map((item) => item.name), ...(source === POLICY_WILDCARD ? [] : [source])])].map(
      (value) => ({ value, label: value }),
    ),
  ];
  const toolNames = tools.map((item) => item.name.slice(source.length + 1));

  const save = useMutation({
    mutationFn: () => (policy ? updatePolicy(policy.id, input) : createPolicy(input)),
    onSuccess: (saved) => {
      queryClient.setQueryData(policiesQuery.queryKey, (current = []) =>
        [...current.filter(({ id }) => id !== saved.id), saved].sort((a, b) => a.position - b.position),
      );
      toast(translate(policy ? "policies.form.saved" : "policies.form.created"));
      onDone();
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  const updateCondition = (next: ConditionDraft) =>
    setConditions((current) => current.map((item) => (item.key === next.key ? next : item)));

  const addCondition = () =>
    setConditions((current) => [...current, { key: crypto.randomUUID(), path: "", op: "eq", value: "" }]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t("policies.form.name")}>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("policies.form.namePlaceholder")}
          autoComplete="off"
          autoFocus={!policy}
        />
      </Field>
      {editableMembers ? (
        <PolicyMembers selected={memberIds ?? policy?.memberIds ?? []} onChange={setMemberIds} />
      ) : (
        <span className="text-xs text-muted-foreground">
          {policy && policy.memberIds?.length !== 0 ? t("policies.form.lockedMembers") : t("policies.form.allMembers")}
        </span>
      )}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">{t("policies.form.source")}</span>
          <Select value={source} onChange={setSource} label={t("policies.form.source")} options={sourceOptions} />
        </div>
        <Field label={t("policies.form.tool")}>
          <Input
            value={tool}
            onChange={(event) => setTool(event.target.value)}
            placeholder={t("policies.form.toolPlaceholder")}
            list={toolListId}
            className="font-mono"
            autoComplete="off"
            spellCheck={false}
          />
          <datalist id={toolListId}>
            {toolNames.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
      </div>
      <span className="-mt-2 text-xs text-muted-foreground">{t("policies.form.toolHint")}</span>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium">{t("policies.form.action")}</span>
        <Select
          value={action}
          onChange={setAction}
          label={t("policies.form.action")}
          options={POLICY_ACTIONS.map((value) => ({
            value,
            label: t(`policies.actions.${value}`),
            description: t(`policies.actionHints.${value}`),
          }))}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-medium">{t("policies.form.conditions")}</span>
        {conditions.map((condition) => (
          <ConditionRow
            key={condition.key}
            condition={condition}
            onChange={updateCondition}
            onRemove={() => setConditions((current) => current.filter((item) => item.key !== condition.key))}
          />
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-fit"
          disabled={conditions.length >= POLICY_CONDITIONS_MAX}
          onClick={addCondition}
        >
          <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
          {t("policies.form.addCondition")}
        </Button>
        <span className="text-xs text-muted-foreground">{t("policies.form.conditionsHint")}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium">{t("policies.form.enabled")}</span>
        <Switch checked={enabled} onCheckedChange={setEnabled} label={t("policies.form.enabled")} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending} disabled={!valid}>
          {t("policies.form.submit")}
        </Button>
      </div>
    </form>
  );
}
