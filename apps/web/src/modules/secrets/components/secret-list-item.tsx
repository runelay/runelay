import type { SecretView } from "@runelay/shared";
import { linkOptions } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { secretKind } from "@/modules/secrets/utils/secret-kind";
import { SecretRow } from "./secret-row";
import { SecretTile } from "./secret-tile";

interface SecretListItemProps {
  secret: SecretView;
  active: boolean;
  opened: boolean;
}

export function SecretListItem({ secret, active, opened }: SecretListItemProps) {
  const t = useT();

  return (
    <SecretRow
      link={linkOptions({
        to: "/secrets",
        search: (prev: Record<string, unknown>) => ({ ...prev, item: secret.id }),
        replace: opened,
      })}
      icon={<SecretTile type={secret.type} site={secret.site} />}
      title={secret.name}
      detail={secretKind(secret, t)}
      active={active}
    />
  );
}
