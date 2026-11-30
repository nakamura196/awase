'use client';

import { useLocale, useTranslations } from 'next-intl';
import { buttonClass } from '@nakamura196/react-ui';
import { Link } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import StatusBadge from '@/components/cookbook/StatusBadge';
import { useOrigin } from '@/components/cookbook/useOrigin';
import { CATEGORIES, chapterUrl, dtsHrefOf, recipesOf, viewerHrefOf, xmlHrefOf } from '@/lib/cookbook';

const linkClass = 'text-[var(--ds-primary)] hover:underline';

// /cookbook: recipes grouped by TEI Guidelines chapter
export default function CookbookContent() {
  const t = useTranslations('Cookbook');
  const locale = useLocale() === 'en' ? 'en' : 'ja';
  const origin = useOrigin();

  return (
    <CommonLayout>
      <PageContainer className="space-y-10">
        <div>
          <h1 className="text-3xl font-bold text-[var(--ds-fg)] [font-family:var(--ds-font-serif)]">{t('title')}</h1>
          <p className="mt-2 text-sm text-[var(--ds-fg-muted)]">{t('lead')}</p>
          <p className="mt-2 text-sm">
            <Link href={dtsHrefOf(origin)} className={linkClass} data-testid="cookbook-dts-link">
              {t('openCatalog')}
            </Link>
          </p>
        </div>
        {CATEGORIES.map((c) => (
          <section key={c.id} id={c.id} className="scroll-mt-20 space-y-4">
            <h2 className="text-xl font-semibold text-[var(--ds-fg)]">
              {c.title[locale]}{' '}
              {c.chapter && (
                <a href={chapterUrl(c.chapter)} target="_blank" rel="noopener noreferrer" className={`${linkClass} text-sm font-normal`}>
                  {t('chapter', { code: c.chapter })}
                </a>
              )}
            </h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {recipesOf(c.id).map((r) => (
                <article
                  key={r.id}
                  id={r.id}
                  data-testid="recipe-card"
                  className="scroll-mt-20 bg-[var(--ds-surface)] rounded-lg border border-[var(--ds-border)] p-4 flex flex-col gap-3"
                >
                  <h3 className="text-lg font-semibold text-[var(--ds-fg)]">
                    <Link href={`/cookbook/${r.id}`} className="hover:text-[var(--ds-primary)] hover:underline">
                      {r.title[locale]}
                    </Link>
                  </h3>
                  <div>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-sm text-[var(--ds-fg-muted)] flex-1">{r.summary[locale]}</p>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <Link href={`/cookbook/${r.id}`} className={linkClass}>
                      {t('details')}
                    </Link>
                    <a href={xmlHrefOf(r)} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      {t('xml')}
                    </a>
                  </div>
                  <Link href={viewerHrefOf(r, origin)} className={`${buttonClass('primary', 'md')} self-start`}>
                    {t('open')}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ))}
      </PageContainer>
    </CommonLayout>
  );
}
