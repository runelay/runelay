import { LinkOffIcon } from "@hugeicons/core-free-icons";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { ShareHero } from "./share-hero";

export function ShareNotice({ title }: { title: string }) {
  return (
    <div className="flex max-w-80 flex-col items-center">
      <ShareHero tile={<GlassTile icon={LinkOffIcon} color="gray" size="hero" />} title={title} />
    </div>
  );
}
