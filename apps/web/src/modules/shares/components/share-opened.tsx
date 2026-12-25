import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { OpenedItem } from "@/modules/shares/utils/shared-item";
import { SaveShared } from "./save-shared";
import { ShareAvailability } from "./share-availability";
import { ShareHero } from "./share-hero";
import { SharedItemTile } from "./shared-item-tile";
import { SharedItemView } from "./shared-item-view";
import { SharedText } from "./shared-text";

interface ShareOpenedProps {
  opened: OpenedItem;
  oneTime: boolean;
  expiresAt: string | null;
}

export function ShareOpened({ opened, oneTime, expiresAt }: ShareOpenedProps) {
  const t = useT();
  const { item } = opened;

  return (
    <div className={cn("flex w-full flex-col items-center", item.kind === "secret" ? "max-w-105" : "max-w-170")}>
      <ShareHero
        tile={<SharedItemTile item={item} size="hero" />}
        title={
          <bdi>
            <SharedText text={item.payload.name} />
          </bdi>
        }
        description={t(oneTime ? "shares.page.lastLook" : `shares.page.from.${item.kind}`)}
        availability={!oneTime && <ShareAvailability expiresAt={expiresAt} />}
      />
      <SharedItemView opened={opened} surface="panel-lit" className="mt-6.5" />
      <SaveShared item={item} oneTime={oneTime} />
    </div>
  );
}
