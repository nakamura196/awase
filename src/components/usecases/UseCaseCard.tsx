'use client';

import { useTranslations } from 'next-intl';
import { buttonClass } from '@nakamura196/react-ui';
import { Link } from '@/i18n/routing';
import UseCaseMedia from '@/components/usecases/UseCaseMedia';
import { hrefOf, sourcesOf, type Locale, type UseCase } from '@/lib/usecases';

const linkClass = 'text-[var(--aw-link)] hover:underline';

// One use case as a row of the list: the video on the left (a cue to its shape before reading),
// then the title, tags as plain text, the note, links and "Open in Awase" on the right.
export default function UseCaseCard({ useCase: u, locale }: { useCase: UseCase; locale: Locale }) {
  const t = useTranslations('UseCases');
  const sourceLabel = u.open.page === 'compare' ? t('manifest') : u.open.page === 'dts' ? t('endpoint') : t('sourceXml');

  return (
    <section id={u.id} className="scroll-mt-20 grid gap-4 p-4 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-6">
      {/* The media frame has its own corners, border and shadow; on a row keep only a thin border */}
      <div className="[&>*]:max-w-none [&>*]:rounded-md [&>*]:shadow-none">
        <UseCaseMedia useCase={u} locale={locale} />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        {/* The date stays on the right even when the title wraps (it used to drop below long titles only) */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 sm:flex-nowrap">
          <h2 className="min-w-0 text-lg font-semibold">
            <Link href={`/usecases/${u.id}`} className={linkClass}>
              {u.title[locale]}
            </Link>
          </h2>
          <span className="shrink-0 whitespace-nowrap text-xs text-[var(--ds-fg-muted)]">
            {t('added')} <time dateTime={u.added}>{u.added}</time>
          </span>
        </div>
        <p className="text-xs text-[var(--ds-fg-muted)]">{u.features.map((f) => t(`features.${f}`)).join(' · ')}</p>
        <p className="text-sm text-[var(--ds-fg-muted)]">{u.note[locale]}</p>
        <div className="mt-auto flex flex-wrap items-center gap-4 pt-1 text-sm">
          <Link href={hrefOf(u.open)} className={buttonClass('primary', 'sm')}>
            {t('open')}
          </Link>
          <Link href={`/usecases/${u.id}`} className={linkClass}>
            {t('details')}
          </Link>
          {sourcesOf(u.open).map((s, i, all) => (
            <a key={s} href={s} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {sourceLabel}
              {all.length > 1 && ` ${i + 1}`}
            </a>
          ))}
          {u.site && (
            <a href={u.site} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {t('site')}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
