import type { ShareKind, SharePayload } from "@runelay/shared";
import { openShare, type ShareKey } from "@runelay/shared/share-crypto";
import { findHiddenCharacters } from "@runelay/shared/share-review";
import { type ReviewFinding, reviewTexts, textsOf } from "./review-texts";

export type SharedItem = { [Kind in ShareKind]: { kind: Kind; payload: SharePayload<Kind> } }[ShareKind];

export interface OpenedItem {
  item: SharedItem;
  hidden: ReviewFinding[];
}

const hiddenIn = (text: string) => findHiddenCharacters(text).map(({ code, line }) => ({ what: code, line }));

export const openItem = async (
  link: ShareKey,
  kind: ShareKind,
  sealed: { ciphertext: string; nonce: string },
): Promise<OpenedItem | null> => {
  const payload = await openShare(link, kind, sealed);
  if (!payload) return null;
  const item = { kind, payload } as SharedItem;
  return { item, hidden: await reviewTexts(textsOf(item), hiddenIn) };
};
