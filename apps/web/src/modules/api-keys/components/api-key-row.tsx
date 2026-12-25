import { Delete02Icon } from "@hugeicons/core-free-icons";
import type { ApiKeyView } from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { IconAction } from "@/components/ui/action/icon-action";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { formatDate } from "@/lib/format";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { apiKeysQuery, deleteApiKey } from "@/modules/api-keys/api/api-keys.api";
import { meQuery } from "@/modules/auth/api/session.api";
import { useCan } from "@/modules/teams/hooks/use-can";

interface ApiKeyRowProps {
  apiKey: ApiKeyView;
}

export function ApiKeyRow({ apiKey }: ApiKeyRowProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  const { data: me } = useQuery(meQuery);
  const canManageAll = useCan("apiKeys.manage");
  const canRevoke = canManageAll || (apiKey.ownerId !== null && apiKey.ownerId === me?.user.id);
  const label = apiKey.name ?? t("apiKeys.unnamed");

  const revoke = useMutation({
    mutationFn: () => deleteApiKey(apiKey.id),
    onMutate: () => {
      const previous = queryClient.getQueryData(apiKeysQuery.queryKey);
      queryClient.setQueryData(apiKeysQuery.queryKey, (keys = []) => keys.filter((key) => key.id !== apiKey.id));
      return previous;
    },
    onSuccess: () => toast(translate("apiKeys.revoked", { name: label })),
    onError: (error, _input, previous) => {
      queryClient.setQueryData(apiKeysQuery.queryKey, previous);
      toast(translateError(error), "error");
    },
  });

  return (
    <div className="relative flex items-center gap-3 rounded-xl bg-muted/60 px-3.5 py-3 transition-colors duration-200 dark:bg-card has-[a]:hover:bg-muted dark:has-[a]:hover:bg-muted/60">
      <GlassTile icon={RailKeyIcon} color="gray" size="md" />
      <div className="flex min-w-0 flex-1 flex-col">
        {canRevoke ? (
          <Link
            to="/activity"
            search={{ keyId: apiKey.id }}
            className="truncate text-[13px] font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring/25 focus-visible:after:ring-inset"
          >
            {label}
          </Link>
        ) : (
          <span className="truncate text-[13px] font-medium">{label}</span>
        )}
        <span className="truncate text-xs text-muted-foreground">
          <code className="font-mono">{apiKey.start}…</code> ·{" "}
          {t("apiKeys.meta", { created: formatDate(apiKey.createdAt), lastUsed: formatDate(apiKey.lastRequest) })}
        </span>
      </div>
      {canRevoke && (
        <IconAction
          icon={PanelActivityIcon}
          label={t("apiKeys.activity")}
          className="relative"
          onClick={() => navigate({ to: "/activity", search: { keyId: apiKey.id } })}
        />
      )}
      {canRevoke && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          trigger={
            <IconAction icon={Delete02Icon} label={t("apiKeys.revoke")} tone="destructive" className="relative" />
          }
          title={t("apiKeys.revokeTitle", { name: label })}
          description={t("apiKeys.revokeDescription")}
          confirmLabel={t("apiKeys.revoke")}
          onConfirm={() => revoke.mutate()}
        />
      )}
    </div>
  );
}
