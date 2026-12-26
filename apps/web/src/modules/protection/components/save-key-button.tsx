import { Download01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";
import { saveTextFile } from "@/lib/save-text-file";
import { cue } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { meQuery } from "@/modules/auth/api/session.api";

const SAVED_MS = 1_600;

export function SaveKeyButton({ entry, secret, className }: { entry: string; secret: string; className?: string }) {
  const t = useT();
  const { data: me } = useQuery(meQuery);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = () => {
    const lines = [
      entry,
      t("protection.setup.keyFile.address", { address: window.location.origin }),
      t("protection.setup.keyFile.account", { account: me?.user.email ?? "" }),
      t("protection.setup.keyFile.key", { key: secret }),
      "",
      t("protection.setup.keyFile.warning"),
      "",
    ];
    saveTextFile(t("protection.setup.keyFile.name"), lines.join("\n"));
    setSaved(true);
    cue("success");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), SAVED_MS);
  };

  return (
    <IconAction
      icon={saved ? Tick02Icon : Download01Icon}
      label={t(saved ? "protection.setup.saveKeyDone" : "protection.setup.saveKey")}
      onClick={save}
      cue={false}
      className={cn(className, saved && "text-success not-disabled:hover:text-success")}
    />
  );
}
