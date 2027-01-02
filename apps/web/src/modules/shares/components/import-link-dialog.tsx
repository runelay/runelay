import type { ShareKind } from "@runelay/shared";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { SHARE_KIND_HOME } from "@/modules/shares/constants/share-kind.constants";
import { useImportLink } from "@/modules/shares/hooks/use-import-link";
import { ImportLinkForm } from "./import-link-form";
import { ImportSavedSkill } from "./import-saved-skill";
import { ShareKindTile } from "./share-kind-tile";
import { SharedItemTile } from "./shared-item-tile";
import { SharedItemView } from "./shared-item-view";

interface ImportLinkDialogProps {
  kind: ShareKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialLink?: string;
  folderId?: string | null;
  folderField?: ReactNode;
}

const SLIDE = { duration: 0.2, ease: [0.2, 0, 0, 1] } as const;
const ACTION = "h-11 text-sm font-semibold sm:h-10";

export function ImportLinkDialog({
  kind,
  open,
  onOpenChange,
  initialLink = "",
  folderId = null,
  folderField,
}: ImportLinkDialogProps) {
  const t = useT();
  const formId = useId();
  const navigate = useNavigate();
  const { screen, host, busy, error, foundKind, look, confirm, save, clear, reset } = useImportLink(kind, folderId);
  const [text, setText] = useState(initialLink);
  const [leaving, setLeaving] = useState(false);
  const [start] = useState(() => (node: HTMLDivElement | null) => {
    if (node && initialLink) look(initialLink);
  });
  const { step } = screen;
  const item = screen.step === "preview" ? screen.opened.item : null;
  const spent = screen.step === "preview" && screen.oneTime;

  const close = () => {
    onOpenChange(false);
    setText("");
    setLeaving(false);
    reset();
  };

  const change = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (busy && step !== "paste") return;
    if (spent && !leaving) return setLeaving(true);
    close();
  };

  const openItem = (id: string) => {
    close();
    if (kind === "secret") return void navigate({ to: "/secrets", search: { item: id } });
    if (kind === "memory") return void navigate({ to: "/memory/$slug", params: { slug: id } });
    void navigate({ to: "/skills/$slug", params: { slug: id } });
  };

  const finish = (id: string) => {
    if (kind === "skill") return setLeaving(false);
    toast(t(`shares.page.saved.${kind}`));
    openItem(id);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) look(text);
  };

  const heading = {
    paste: { title: t("shares.import.action"), description: t(`shares.import.description.${kind}`) },
    confirm: { title: t("shares.import.onceTitle"), description: t("shares.import.onceHint") },
    preview: { title: item?.payload.name ?? "", description: t("shares.receivedFrom", { host }) },
    saved: {
      title: screen.step === "saved" ? screen.name : "",
      description: t("shares.receivedFrom", { host }),
    },
  }[step];

  const footer = {
    paste: (
      <Button type="submit" form={formId} loading={busy} disabled={!text.trim()} className={`${ACTION} w-full`}>
        {t("shares.import.next")}
      </Button>
    ),
    confirm: (
      <Button loading={busy} onClick={confirm} className={`${ACTION} w-full`}>
        {t(`shares.page.see.${kind}`)}
      </Button>
    ),
    preview: (
      <div className="flex flex-col gap-2.5">
        {(leaving || kind === "skill") && (
          <p role={leaving ? "alert" : undefined} className="text-center text-[13px] text-pretty text-muted-foreground">
            {t(leaving ? "shares.import.leaveHint" : "shares.page.readFirst")}
          </p>
        )}
        <div className="flex gap-2">
          {leaving && (
            <Button variant="glass" disabled={busy} onClick={close} className="h-11 flex-1 text-sm sm:h-10">
              {t("shares.import.leave")}
            </Button>
          )}
          <Button loading={busy} onClick={() => save(finish)} className={`${ACTION} flex-1`}>
            {t("shares.import.save")}
          </Button>
        </div>
      </div>
    ),
    saved: undefined,
  }[step];

  return (
    <Dialog
      open={open}
      onOpenChange={change}
      leading={
        item ? (
          <SharedItemTile item={item} size="panel" />
        ) : (
          step === "saved" && <ShareKindTile kind="skill" size="panel" />
        )
      }
      title={heading.title}
      description={heading.description}
      contentClassName={step === "preview" ? "border-0 panel-lit sm:max-w-xl" : "border-0 panel-lit sm:max-w-md"}
      footer={footer}
    >
      <div ref={start}>
        <AnimatedHeight>
          <AnimatePresence initial={false} mode="wait">
            <m.div
              key={step}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={SLIDE}
              className="flex flex-col gap-3 p-px"
            >
              {screen.step === "paste" && (
                <ImportLinkForm
                  id={formId}
                  value={text}
                  error={error}
                  foundKind={foundKind}
                  onChange={(next) => {
                    setText(next);
                    clear();
                  }}
                  onPaste={look}
                  onSubmit={submit}
                  onOpenHome={(found) => {
                    close();
                    void navigate({ to: SHARE_KIND_HOME[found] });
                  }}
                />
              )}
              {screen.step === "preview" && <SharedItemView opened={screen.opened} surface="bg-foreground/[0.04]" />}
              {screen.step === "preview" && folderField}
              {screen.step === "saved" && <ImportSavedSkill slug={screen.id} onOpen={() => openItem(screen.id)} />}
              {step !== "paste" && error && (
                <p role="alert" className="text-[13px] text-destructive">
                  {error}
                </p>
              )}
            </m.div>
          </AnimatePresence>
        </AnimatedHeight>
      </div>
    </Dialog>
  );
}
