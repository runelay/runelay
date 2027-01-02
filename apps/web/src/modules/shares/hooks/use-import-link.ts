import { importShareSchema, type ShareKind } from "@runelay/shared";
import { shareAccess } from "@runelay/shared/share-crypto";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { type MessageKey, translate, translateError } from "@/lib/i18n";
import { knowledgeCounts } from "@/modules/knowledge/api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { importShare } from "@/modules/shares/api/shares.api";
import { SHARE_COLLECTION } from "@/modules/shares/constants/share-kind.constants";
import { readShareLink, type SharedLink } from "@/modules/shares/utils/read-share-link";
import { saveShared } from "@/modules/shares/utils/save-shared";
import { type OpenedItem, openItem } from "@/modules/shares/utils/shared-item";

export type ImportScreen =
  | { step: "paste" }
  | { step: "confirm" }
  | { step: "preview"; opened: OpenedItem; oneTime: boolean }
  | { step: "saved"; id: string; name: string };

const PASTE: ImportScreen = { step: "paste" };

export const useImportLink = (kind: ShareKind, skillFolderId: string | null = null) => {
  const queryClient = useQueryClient();
  const link = useRef<SharedLink | null>(null);
  const run = useRef(0);
  const [screen, setScreen] = useState<ImportScreen>(PASTE);
  const [host, setHost] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foundKind, setFoundKind] = useState<ShareKind | null>(null);

  const clear = () => {
    setError(null);
    setFoundKind(null);
  };

  const reset = () => {
    run.current += 1;
    link.current = null;
    setScreen(PASTE);
    setBusy(false);
    clear();
  };

  const attempt = async (work: (current: () => boolean) => Promise<void>) => {
    const mine = ++run.current;
    const current = () => mine === run.current;
    clear();
    setBusy(true);
    try {
      await work(current);
    } catch (failure) {
      if (current()) setError(translateError(failure));
    } finally {
      if (current()) setBusy(false);
    }
  };

  const open = (confirm: boolean) =>
    attempt(async (current) => {
      const target = link.current;
      if (!target) return;
      const { origin, id, key } = target;
      const answer = await importShare({ origin, id, access: await shareAccess(key), kind, confirm });
      if (!current()) return;
      if (answer.kind !== kind) {
        setFoundKind(answer.kind);
        return setScreen(PASTE);
      }
      if (!answer.sealed) return setScreen({ step: "confirm" });
      const opened = await openItem(target, kind, answer.sealed);
      if (!current()) return;
      if (opened) return setScreen({ step: "preview", opened, oneTime: answer.oneTime });
      setError(translate("shares.page.gone"));
      setScreen(PASTE);
    });

  const refuse = (message: MessageKey) => {
    run.current += 1;
    setBusy(false);
    setFoundKind(null);
    setError(translate(message));
  };

  const look = (text: string) => {
    const target = readShareLink(text);
    if (!target) return refuse("shares.import.incomplete");
    if (!importShareSchema.shape.origin.safeParse(target.origin).success) return refuse("shares.import.insecure");
    link.current = target;
    setHost(new URL(target.origin).host);
    void open(false);
  };

  const save = (onSaved: (id: string, name: string) => void) =>
    attempt(async (current) => {
      if (screen.step !== "preview") return;
      const { item } = screen.opened;
      const id = await saveShared(item, host, skillFolderId);
      void queryClient.invalidateQueries({ queryKey: [SHARE_COLLECTION[kind]] });
      void queryClient.invalidateQueries({ queryKey: knowledgeCounts.queryKey });
      void queryClient.invalidateQueries({ queryKey: memoryFoldersQuery.queryKey });
      if (!current()) return;
      if (kind === "skill") setScreen({ step: "saved", id, name: item.payload.name });
      onSaved(id, item.payload.name);
    });

  return { screen, host, busy, error, foundKind, look, confirm: () => open(true), save, clear, reset };
};
