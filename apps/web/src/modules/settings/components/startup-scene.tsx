import { useT } from "@/lib/i18n";
import { STARTUP_POINTS } from "@/modules/settings/constants/settings.constants";
import { StartupIllustration } from "./startup-illustration";
import { StartupPoint } from "./startup-point";

export function StartupScene({ on }: { on: boolean }) {
  const t = useT();

  return (
    <div className="@container">
      <div className="grid gap-3 @lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] @lg:items-center @lg:gap-5">
        <StartupIllustration on={on} />
        <ul className="flex flex-col gap-2.5 px-1 @lg:px-0">
          {STARTUP_POINTS.map((point) => (
            <StartupPoint key={point.label} icon={point.icon} label={t(point.label)} />
          ))}
        </ul>
      </div>
    </div>
  );
}
