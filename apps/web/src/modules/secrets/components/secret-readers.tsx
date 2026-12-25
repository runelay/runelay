import { Add01Icon } from "@hugeicons/core-free-icons";
import type { SecretView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { ApiKeyPicker, type PickedApiKey } from "./api-key-picker";

export function SecretReaders({ secret }: { secret: SecretView }) {
  const t = useT();
  const { data: apiKeys } = useQuery(ownApiKeysQuery());
  const { update } = useSecretActions(secret.id);
  const readers = secret.apiKeyIds.map((id) => {
    const apiKey = apiKeys?.find((item) => item.id === id);
    return { id, name: apiKey?.name ?? null, start: apiKey?.start };
  });

  const toggle = ({ id }: PickedApiKey, checked: boolean) => {
    const rest = secret.apiKeyIds.filter((current) => current !== id);
    update.mutate({ secret, input: { apiKeyIds: checked ? [...rest, id] : rest } });
  };

  return (
    <div className="flex min-h-12 items-center gap-2.5 py-2 pr-1.5 pl-3.5">
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-[11.5px] leading-4 text-muted-foreground">{t("secrets.detail.readers")}</h3>
        {readers.length === 0 ? (
          <p className="text-[13px] leading-[18px]">{t("secrets.detail.noReaders")}</p>
        ) : (
          <ul className="mt-1 flex flex-wrap gap-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {readers.map(({ id, name, start }) => (
                <m.li
                  key={id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ ...UI_SPRING, mass: 0.7 }}
                  title={start ? `${start}…` : undefined}
                  className="max-w-full truncate rounded-md bg-foreground/[0.06] px-2 py-0.5 text-xs leading-[18px] font-medium"
                >
                  {name ?? t("secrets.form.unnamedKey")}
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
      <ApiKeyPicker
        value={readers}
        onToggle={toggle}
        trigger={
          <IconAction
            icon={Add01Icon}
            label={t("secrets.detail.chooseKeys")}
            className="size-11 text-muted-foreground sm:size-8"
          />
        }
      />
    </div>
  );
}
