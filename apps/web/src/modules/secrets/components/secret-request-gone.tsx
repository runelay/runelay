import { Clock01Icon } from "@hugeicons/core-free-icons";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { SecretEmpty } from "./secret-empty";

export function SecretRequestGone() {
  const t = useT();
  const navigate = useNavigate();

  return (
    <SecretEmpty
      icon={<GlassTile icon={Clock01Icon} color="gray" size="lg" />}
      title={t("secrets.requests.goneTitle")}
      description={t("secrets.requests.goneDescription")}
      action={
        <Button variant="glass" onClick={() => navigate({ to: "/secrets/requests" })} className="h-11 sm:h-8">
          {t("secrets.requests.goneAction")}
        </Button>
      }
    />
  );
}
