import type { KnowledgeDetail } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { InfoTip } from "@/components/ui/form/info-tip";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { requiredConnections } from "./model";

const DOTS = {
  ok: "bg-success",
  idle: "bg-muted-foreground/40",
  needs_auth: "bg-warning",
  disabled: "bg-warning",
  missing: "bg-warning",
  error: "bg-destructive",
};
const isKnown = (state: string): state is keyof typeof DOTS => Object.hasOwn(DOTS, state);

export function RequiredConnections({ requirements }: Pick<KnowledgeDetail, "requirements">) {
  const t = useT();
  const { data: sources } = useQuery(sourcesQuery);

  return (
    <section className="min-w-0">
      <h2 className="flex min-h-8 items-center gap-1 text-muted-foreground">
        {t("knowledge.requirements")}
        <InfoTip content={t("knowledge.checkHint")} />
      </h2>
      <ul>
        {requiredConnections(requirements).map(({ name, state, operations }) => {
          const label = isKnown(state) ? t(`knowledge.${state}`) : state;
          const connect = `${t("knowledge.connect")} ${name}`;
          const action =
            "ml-auto flex min-h-11 shrink-0 items-center rounded-sm font-medium outline-none transition-colors duration-200 hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6";
          return (
            <li key={name} className="flex min-h-11 min-w-0 items-center gap-2 sm:min-h-8">
              <Tooltip
                openOnTap
                content={
                  <span className="grid gap-0.5">
                    <span>{label}</span>
                    {operations.map((operation) => (
                      <span key={operation} className="font-mono wrap-anywhere">
                        {operation}
                      </span>
                    ))}
                  </span>
                }
              >
                <button
                  type="button"
                  className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
                >
                  <ConnectorIcon
                    name={name}
                    icon={sources?.find((source) => source.name === name)?.icon ?? null}
                    size="sm"
                  />
                  <span className="min-w-0 truncate">{name}</span>
                  <span
                    role="img"
                    aria-label={label}
                    className={cn("size-2 shrink-0 rounded-full", isKnown(state) ? DOTS[state] : "bg-warning")}
                  />
                </button>
              </Tooltip>
              {state === "missing" && (
                <Link to="/connectors" aria-label={connect} className={action}>
                  {t("knowledge.connect")}
                </Link>
              )}
              {!["ok", "idle", "missing"].includes(state) && (
                <Link to="/connectors/$name" params={{ name }} aria-label={connect} className={action}>
                  {t("knowledge.connect")}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
