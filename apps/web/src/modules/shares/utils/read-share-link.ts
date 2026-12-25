import { parseShareLink, type ShareKey } from "@runelay/shared/share-crypto";

export interface SharedLink extends ShareKey {
  origin: string;
}

export const readShareLink = (text: string): SharedLink | null => {
  const address = text.trim();
  const url = /^https?:\/\//i.test(address) ? address : `https://${address}`;
  if (!URL.canParse(url)) return null;
  const { origin, pathname, hash } = new URL(url);
  const link = parseShareLink({ pathname, hash });
  return link && { ...link, origin };
};
