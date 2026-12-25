import type { SecretRequestStatus } from "@runelay/shared";
import { useT } from "@/lib/i18n";

interface SecretRequestSentenceProps {
  agent: string;
  status: SecretRequestStatus;
}

export function SecretRequestSentence({ agent, status }: SecretRequestSentenceProps) {
  const t = useT();
  const [before, after] = t(`secrets.request.${status}.sentence`).split("{agent}");

  return (
    <p className="text-center text-[15px] text-balance wrap-anywhere">
      {before}
      <bdi className="font-semibold">{agent}</bdi>
      {after}
    </p>
  );
}
