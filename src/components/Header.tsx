'use client';

import { useTranslations, useLocale } from 'next-intl';
import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { ThemeToggle, LanguageSwitcher } from '@nakamura196/react-ui';

const GITHUB_PATH =
  'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z';

const NAV = [
  { href: '/compare', key: 'compare' },
  { href: '/dts', key: 'dts' },
  { href: '/usecases', key: 'usecases' },
  { href: '/cookbook', key: 'cookbook' },
  { href: '/help', key: 'help' },
  { href: '/news', key: 'news' },
] as const;

// The "search / database portal" header of the ldas-design-system guideline: a dark blue bar on every page.
// compact: pages that use the whole screen (viewer, compare) get the same bar, only lower, to leave room for the content.
const Header = ({ compact = false }: { compact?: boolean }) => {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations('Header');

  const changeLanguage = (newLocale: string) => {
    // 現在のパスから言語部分を除去
    const currentPath = pathname.replace(/^\/[^\/]+/, '');

    // クエリパラメータを維持
    const searchParams = new URLSearchParams(window.location.search);
    const queryString = searchParams.toString();

    // 新しいパスを構築
    const newPath = `/${newLocale}${currentPath}`;
    const fullPath = queryString ? `${newPath}?${queryString}` : newPath;

    router.push(fullPath);
  };

  const currentSection = pathname.replace(/^\/[^/]+/, '');
  const isActive = (href: string) => currentSection === href || currentSection.startsWith(`${href}/`);

  return <PortalHeader compact={compact} isActive={isActive} locale={locale} changeLanguage={changeLanguage} />;
};

function SourceLink({ label }: { label: string }) {
  return (
    <a
      href="https://github.com/nakamura196/awase"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="hidden h-9 w-9 items-center justify-center rounded-md hover:bg-white/10 sm:inline-flex!"
    >
      <svg viewBox="0 0 16 16" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d={GITHUB_PATH} />
      </svg>
    </a>
  );
}

// 64px dark blue bar, white text, the current page underlined in yellow.
// With 6 items, the guideline asks for a "Menu" button that folds them on narrow screens (below md).
// The `!` on the breakpoint classes: the viewer also loads @nakamura196/iiif-viewer's stylesheet, which carries
// its own .hidden / .inline-flex after ours and would otherwise undo md:flex and md:hidden on that page.
function PortalHeader({
  compact,
  isActive,
  locale,
  changeLanguage,
}: {
  compact: boolean;
  isActive: (href: string) => boolean;
  locale: string;
  changeLanguage: (l: string) => void;
}) {
  const t = useTranslations('Header');
  const [open, setOpen] = useState(false);
  const navLinks = (vertical: boolean) =>
    NAV.map((n) => {
      const active = isActive(n.href);
      return (
        <Link
          key={n.href}
          href={n.href}
          aria-current={active ? 'page' : undefined}
          className={
            vertical
              ? `block border-l-2 px-3 py-2 ${active ? 'border-[var(--ds-yellow)] font-medium' : 'border-transparent hover:bg-white/10'}`
              : `whitespace-nowrap border-b-2 py-1 ${active ? 'border-[var(--ds-yellow)]' : 'border-transparent hover:border-white/60'}`
          }
        >
          {t(n.key)}
        </Link>
      );
    });

  return (
    <header className="aw-on-blue shrink-0 bg-[var(--aw-header)]">
      {/* Full-screen pages span the whole width, so the bar does too */}
      <div className={`flex ${compact ? 'h-12 px-3 sm:px-4' : 'container mx-auto h-16 px-4'} items-center justify-between gap-3`}>
        <div className="flex min-w-0 items-center gap-6">
          <Link href="/" className="shrink-0 text-lg font-bold leading-none hover:opacity-90">
            {t('title')}
          </Link>
          <nav aria-label={t('nav')} className="hidden items-center gap-5 text-[15px] md:flex!">
            {navLinks(false)}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <SourceLink label={t('source')} />
          <ThemeToggle />
          <LanguageSwitcher
            current={locale}
            onChange={changeLanguage}
            locales={[
              { code: 'ja', label: '日本語' },
              { code: 'en', label: 'English' },
            ]}
          />
          <button
            type="button"
            aria-expanded={open}
            aria-controls="aw-portal-menu"
            onClick={() => setOpen((v) => !v)}
            className="ml-1 inline-flex h-9 items-center gap-1 rounded-md border border-white/45 px-2 text-sm hover:bg-white/10 md:hidden!"
          >
            <span aria-hidden="true">☰</span>
            {t('menu')}
          </button>
        </div>
      </div>
      {open && (
        <nav id="aw-portal-menu" aria-label={t('nav')} className="border-t border-white/20 pb-2 text-[15px] md:hidden!">
          <div className={compact ? 'px-3 sm:px-4' : 'container mx-auto px-4'}>{navLinks(true)}</div>
        </nav>
      )}
    </header>
  );
}

export default Header;
