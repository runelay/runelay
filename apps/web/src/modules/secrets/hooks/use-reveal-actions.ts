import type { SecretView } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { copyValue, revealValues } from "@/modules/protection/stores/reveal.store";

const GIVEN_UP = ["UNLOCK_REQUIRED", "PROTECTION_REQUIRED"];

const showError = (error: Error) => {
  if (error instanceof ApiError && GIVEN_UP.includes(error.code)) return;
  toast(translateError(error), "error");
};

export const useRevealActions = ({ id, name }: SecretView) => {
  const reveal = useMutation({
    mutationFn: (field?: string) => revealValues(id, name, field),
    onError: showError,
  });

  const copy = useMutation({
    mutationFn: (field?: string) => copyValue(id, name, field),
    onSuccess: () => toast(translate("secrets.detail.copied")),
    onError: showError,
  });

  return { reveal, copy };
};
