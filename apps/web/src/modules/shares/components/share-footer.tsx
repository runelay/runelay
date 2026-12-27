import { useT } from "@/lib/i18n";
import { SHARE_FOOTER_LINKS } from "@/modules/shares/constants/share-footer.constants";

export function ShareFooter() {
  const t = useT();

  return (
    <footer className="mt-14 flex w-full max-w-170 flex-col items-center gap-x-5 gap-y-1 text-xs text-muted-foreground sm:flex-row sm:justify-between">
      <nav aria-label={t("shares.footer.label")}>
        <ul className="flex flex-wrap justify-center gap-x-5">
          {SHARE_FOOTER_LINKS.map(({ key, href }) => (
            <li key={key}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center rounded-md transition-colors duration-200 hover:text-foreground sm:min-h-8"
              >
                {t(`shares.footer.${key}`)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <span>© runelay</span>
    </footer>
  );
}
