import { ArrowRight01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeProposal, KnowledgeProposalSummary } from "@runelay/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { TABLE_ROW } from "@/components/ui/data/table-surface";
import { Dialog, DIALOG_HEADER_BUTTON } from "@/components/ui/overlay/dialog";
import { Popover } from "@/components/ui/overlay/popover";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { api } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { meQuery } from "@/modules/auth/api/session.api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { useCan } from "@/modules/teams/hooks/use-can";
import { read, useCapabilities, useChange, usePersonName } from "./api";
import { LibraryIcon } from "./library-rows";
import { segment } from "./model";
import { Notice } from "./notice";
import { ProposalComparison } from "./proposal-comparison";
import { ProposalEditor } from "./proposal-editor";
import { ProposalStatus } from "./proposal-status";
import { SourceLink } from "./source-link";

const pathOf = (id: string) => `/knowledge/proposals/${segment(id)}`;

export function ProposalRow({ row: listed }: { row: KnowledgeProposalSummary }) {
  const t = useT();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const content = read<KnowledgeProposal>(pathOf(listed.id));
  const query = useQuery({ ...content, enabled: open });
  const proposal = query.isError ? undefined : query.data;
  const row = proposal ?? listed;
  const setDialog = (value: boolean) => {
    setOpen(value);
    if (value) return;
    setEditing(false);
    client.removeQueries({ queryKey: content.queryKey, exact: true });
  };
  return (
    <Dialog
      open={open}
      onOpenChange={setDialog}
      leading={
        <span className="self-start">
          <LibraryIcon kind={row.kind} />
        </span>
      }
      title={row.before && !row.before.redacted ? row.before.name : row.title}
      description={row.reason}
      headerAction={<ProposalInfo row={row} />}
      footer={
        open && (
          <ProposalActions
            row={row}
            ready={!!proposal}
            editing={editing}
            setEditing={setEditing}
            close={() => setDialog(false)}
          />
        )
      }
      contentClassName={cn(
        SENSITIVE_CLASS,
        "sm:max-w-2xl gap-3 [overflow-wrap:anywhere] [&>div:first-child>div:first-child]:max-h-[25dvh] [&>div:first-child>div:first-child]:overflow-y-auto [&>div:first-child>div:first-child]:overscroll-contain",
      )}
      bodyClassName={`${SENSITIVE_CLASS} gap-2 text-[13px]`}
      trigger={
        <button
          type="button"
          className={cn(
            TABLE_ROW,
            "grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset sm:grid-cols-[auto_minmax(0,1fr)_10rem_auto] lg:grid-cols-[auto_minmax(0,1fr)_10rem_7rem_auto]",
          )}
        >
          <span className="self-start">
            <LibraryIcon kind={row.kind} />
          </span>
          <span className="grid min-w-0 gap-0.5">
            <span className="truncate text-[13px] font-medium text-foreground">{row.title}</span>
            <span className="truncate">
              <span className="sr-only">{t(`knowledge.${row.kind}`)} · </span>
              {row.reason}
            </span>
          </span>
          <span className="col-start-2 row-start-2 flex min-w-0 sm:col-start-auto sm:row-start-auto">
            <ProposalStatus row={row} />
          </span>
          <time dateTime={row.updatedAt} className="hidden text-right lg:block">
            {formatDate(row.updatedAt)}
          </time>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={15}
            strokeWidth={1.8}
            aria-hidden
            className="max-sm:col-start-3 max-sm:row-span-2 max-sm:row-start-1"
          />
        </button>
      }
    >
      {proposal ? (
        <ProposalDetail row={proposal} editing={editing} onSaved={() => setDialog(false)} />
      ) : (
        <Notice query={query} />
      )}
    </Dialog>
  );
}

function ProposalInfo({ row }: { row: KnowledgeProposalSummary }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const label = t("knowledge.details");
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      fitViewport
      align="end"
      className={cn(SENSITIVE_CLASS, "w-72 grid gap-2 p-3 text-xs [overflow-wrap:anywhere]")}
      trigger={
        <Tooltip content={label} when={() => !open}>
          <button type="button" aria-label={label} className={DIALOG_HEADER_BUTTON}>
            <HugeiconsIcon icon={InformationCircleIcon} size={17} strokeWidth={1.7} aria-hidden />
          </button>
        </Tooltip>
      }
    >
      <ProposalMetadata row={row} />
    </Popover>
  );
}

function ProposalMetadata({ row }: { row: KnowledgeProposalSummary }) {
  const t = useT();
  const folders = useQuery(memoryFoldersQuery);
  const folder = findFolder(folders.data, row.folderId);
  const author = usePersonName(row.authorId);
  const reviewer = usePersonName(row.reviewerId);
  return (
    <>
      <div className="sm:hidden">
        <ProposalStatus row={row} />
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 [&_dt]:text-muted-foreground">
        <dt>{t("knowledge.author")}</dt>
        <dd>
          {author} · {t(row.origin === "agent" ? "knowledge.agentOrigin" : "knowledge.human")}
        </dd>
        <dt>{t("knowledge.folderLabel")}</dt>
        <dd>
          {row.folderId
            ? (folder?.name ?? (folders.isPending ? "…" : t("knowledge.unnamed")))
            : t("knowledge.noFolder")}
        </dd>
        <dt>{t("knowledge.dateLabel")}</dt>
        <dd>
          <time dateTime={row.updatedAt}>{formatDateTime(row.updatedAt)}</time>
        </dd>
        {reviewer && (
          <>
            <dt>{t("knowledge.reviewer")}</dt>
            <dd>
              {reviewer}
              {row.reviewerOrigin &&
                ` · ${t(row.reviewerOrigin === "agent" ? "knowledge.agentOrigin" : "knowledge.human")}`}
            </dd>
          </>
        )}
      </dl>
      {row.before && !row.before.redacted && (
        <SourceLink kind={row.kind} slug={row.slug} revision={row.before.revision} compact />
      )}
    </>
  );
}

function ProposalDetail({ row, editing, onSaved }: { row: KnowledgeProposal; editing: boolean; onSaved: () => void }) {
  const t = useT();
  const write = useCan(row.kind === "memory" ? "memories.write" : "skills.write");
  return (
    <>
      {row.stale && (
        <p role="alert" className="rounded-lg bg-warning/10 px-3 py-2 text-xs">
          {t("knowledge.newBase")}
        </p>
      )}
      <div className="shrink-0">
        <ProposalComparison row={row} />
      </div>
      {editing && write && row.canEdit && (
        <ProposalEditor key={`${row.updatedAt}:${row.before?.revision}`} existing={row} onSaved={onSaved} />
      )}
    </>
  );
}

function ProposalActions({
  row,
  ready,
  editing,
  setEditing,
  close,
}: {
  row: KnowledgeProposalSummary;
  ready: boolean;
  editing: boolean;
  setEditing: (value: boolean) => void;
  close: () => void;
}) {
  const t = useT();
  const caps = useCapabilities();
  const user = useQuery(meQuery).data?.user;
  const write = useCan(row.kind === "memory" ? "memories.write" : "skills.write");
  const review = useCan("knowledge.review");
  const canDecide =
    write && review && caps?.canReview && row.canReview && user && user.id !== row.authorId && row.state === "pending";
  const change = useChange(
    (action: "submit" | "approve" | "reject" | "withdraw") =>
      api.post<KnowledgeProposal>(pathOf(row.id), { updatedAt: row.updatedAt, action }),
    close,
  );
  const blocked = !ready || change.isPending;
  return (
    <div className="flex items-center justify-between gap-2 max-sm:justify-end max-sm:has-[>div:last-child:empty]:hidden">
      <div className="hidden sm:flex">
        <ProposalStatus row={row} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden max-sm:[&_button]:min-h-11">
        {write && row.canEdit && (
          <>
            {!editing && (
              <Button variant="ghost" disabled={blocked} onClick={() => change.mutate("withdraw")}>
                {t("knowledge.withdraw")}
              </Button>
            )}
            <Button variant="glass" disabled={blocked} onClick={() => setEditing(!editing)}>
              {t(editing ? "knowledge.close" : "knowledge.edit")}
            </Button>
            {!editing && row.state === "draft" && (
              <Button disabled={blocked || row.stale} onClick={() => change.mutate("submit")}>
                {t("knowledge.submit")}
              </Button>
            )}
          </>
        )}
        {canDecide && (
          <>
            <Button
              type="button"
              variant="ghost"
              className="bg-foreground/[0.09] text-foreground not-disabled:hover:bg-destructive/15"
              disabled={blocked}
              loading={change.isPending && change.variables === "reject"}
              onClick={() => change.mutate("reject")}
            >
              {t("knowledge.reject")}
            </Button>
            <Button
              type="button"
              disabled={blocked || row.stale || row.before?.redacted}
              loading={change.isPending && change.variables === "approve"}
              onClick={() => change.mutate("approve")}
            >
              {t("knowledge.approve")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
