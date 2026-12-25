import { useState } from "react";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { SettingsAction } from "./settings-action";

interface SettingsConfirmProps {
  label: string;
  title: string;
  description: string;
  loading?: boolean;
  onConfirm: () => void;
}

export function SettingsConfirm({ label, title, description, loading, onConfirm }: SettingsConfirmProps) {
  const [open, setOpen] = useState(false);

  return (
    <ConfirmPopover
      open={open}
      onOpenChange={setOpen}
      trigger={<SettingsAction loading={loading}>{label}</SettingsAction>}
      title={title}
      description={description}
      confirmLabel={label}
      onConfirm={onConfirm}
    />
  );
}
