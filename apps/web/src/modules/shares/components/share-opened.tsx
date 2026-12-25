import type { SharePayload } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { SecretTypeTile } from "@/modules/secrets/components/secret-type-tile";
import { SaveSharedSecret } from "./save-shared-secret";
import { ShareAvailability } from "./share-availability";
import { ShareHero } from "./share-hero";
import { SharedSecretCard } from "./shared-secret-card";

interface ShareOpenedProps {
  payload: SharePayload<"secret">;
  oneTime: boolean;
  expiresAt: string | null;
}

export function ShareOpened({ payload, oneTime, expiresAt }: ShareOpenedProps) {
  const t = useT();

  return (
    <div className="flex w-full max-w-105 flex-col items-center">
      <ShareHero
        tile={<SecretTypeTile type={payload.type} size="hero" />}
        title={<bdi>{payload.name}</bdi>}
        description={t(oneTime ? "shares.page.lastLook" : "shares.page.from")}
        availability={!oneTime && <ShareAvailability expiresAt={expiresAt} />}
      />
      <SharedSecretCard payload={payload} />
      <SaveSharedSecret payload={payload} />
    </div>
  );
}
