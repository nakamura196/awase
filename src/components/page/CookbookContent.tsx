'use client';

import { useLocale, useTranslations } from 'next-intl';
import { buttonClass } from '@nakamura196/react-ui';
import { Link } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import PageHero from '@/components/layout/PageHero';
import Panel from '@/components/layout/Panel';
import StatusBadge from '@/components/cookbook/StatusBadge';
import { useOrigin } from '@/components/cookbook/useOrigin';
import { CATEGORIES, chapterUrl, dtsHrefOf, recipesOf, viewerHrefOf, xmlHrefOf } from '@/lib/cookbook';

const linkClass = 'text-[var(--aw-link)] hover:underline';

// /cookbook: recipes grouped by TEI Guidelines chapter. One panel per chapter, one recipe per row
export default function CookbookContent() {
  const t = useTranslations('Cookbook');
  const locale = useLocale() === 'en' ? 'en' : 'ja';
  const origin = useOrigin();

  return (
    <CommonLayout>
      <PageHero title={t('title')} sub={t('lead')} />
      <PageContainer className="space-y-6">
        <p className="text-sm">
          <Link href={dtsHrefOf(origin)} className={linkClass} data-testid="cookbook-dts-link">
            {t('openCatalog')}
          </Link>
        </p>
        {CATEGORIES.map((c) => {
          const recipes = recipesOf(c.id);
          return (
            <Panel as="section" key={c.id} id={c.id} className="scroll-mt-20">
              <h2 className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--aw-panel-border)] px-4 py-2.5 text-base font-semibold">
                <span>{c.title[locale]}</span>
                {c.chapter && (
                  <a href={chapterUrl(c.chapter)} target="_blank" rel="noopener noreferrer" className={`${linkClass} text-sm font-normal`}>
                    {t('chapter', { code: c.chapter })}
                  </a>
                )}
              </h2>
              <ul className="divide-y divide-[var(--aw-panel-border)]">
                {recipes.map((r) => (
                  <li
                    key={r.id}
                    id={r.id}
                    data-testid="recipe-card"
                    className="scroll-mt-20 flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-semibold">
                        <Link href={`/cookbook/${r.id}`} className={linkClass}>
                          {r.title[locale]}
                        </Link>
                      </h3>
                      <p className="text-sm text-[var(--ds-fg-muted)]">{r.summary[locale]}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-3 text-sm sm:justify-end">
                      <StatusBadge status={r.status} />
                      <Link href={`/cookbook/${r.id}`} className={linkClass}>
                        {t('details')}
                      </Link>
                      <a href={xmlHrefOf(r)} target="_blank" rel="noopener noreferrer" className={linkClass}>
                        {t('xml')}
                      </a>
                      <Link href={viewerHrefOf(r, origin)} className={buttonClass('secondary', 'sm')}>
                        {t('open')}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          );
        })}
      </PageContainer>
    </CommonLayout>
  );
}
