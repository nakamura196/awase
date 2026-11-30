'use client';

import { useLocale, useTranslations } from 'next-intl';
import { buttonClass } from '@nakamura196/react-ui';
import { Link } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import CopyLinkButton from '@/components/page/CopyLinkButton';
import StatusBadge from '@/components/cookbook/StatusBadge';
import { useOrigin } from '@/components/cookbook/useOrigin';
import { CATEGORIES, chapterUrl, dtsHrefOf, elementUrl, recipeById, viewerHrefOf, xmlHrefOf } from '@/lib/cookbook';

const linkClass = 'text-[var(--ds-primary)] hover:underline';

// /cookbook/<id>: one recipe. The TEI source is passed in by the page (read at build time)
export default function CookbookRecipeContent({ id, source }: { id: string; source: string }) {
  const t = useTranslations('Cookbook');
  const locale = useLocale() === 'en' ? 'en' : 'ja';
  const origin = useOrigin();
  const r = recipeById(id);
  if (!r) return null;
  const category = CATEGORIES.find((c) => c.id === r.category);

  return (
    <CommonLayout>
      <PageContainer width="text" className="space-y-8">
        <p className="text-sm">
          <Link href="/cookbook" className={linkClass}>
            ← {t('back')}
          </Link>
        </p>
        <header className="space-y-3">
          <h1 className="text-3xl font-bold text-[var(--ds-fg)] [font-family:var(--ds-font-serif)]">{r.title[locale]}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={r.status} />
            {category && (
              <span className="text-xs px-2 py-0.5 rounded-full border border-[var(--ds-border)] text-[var(--ds-fg-muted)]">
                {category.title[locale]}
              </span>
            )}
          </div>
        </header>

        <p className="leading-relaxed text-[var(--ds-fg)]">{r.summary[locale]}</p>

        {r.note && (
          <p
            data-testid="recipe-note"
            className="rounded border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3 text-sm text-[var(--ds-fg-muted)]"
          >
            <strong className="text-[var(--ds-fg)]">{t('unsupportedNote')}</strong> {r.note[locale]}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <a href={chapterUrl(r.chapter)} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {t('chapter', { code: r.chapter })}
          </a>
          {r.elements.map((e) => (
            <a key={e} href={elementUrl(e)} target="_blank" rel="noopener noreferrer" className={`${linkClass} font-mono`}>
              &lt;{e}&gt;
            </a>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href={viewerHrefOf(r, origin)} className={buttonClass('primary', 'md')}>
            {t('open')}
          </Link>
          <Link href={dtsHrefOf(origin, r.id)} className={buttonClass('secondary', 'md')}>
            {t('openDts')}
          </Link>
          <a href={xmlHrefOf(r)} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {t('xml')}
          </a>
          <CopyLinkButton label={t('copyLink')} done={t('copied')} />
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[var(--ds-fg)]">{t('source')}</h2>
          <pre
            data-testid="recipe-source"
            className="overflow-x-auto rounded border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 text-xs leading-relaxed"
          >
            <code>{source}</code>
          </pre>
        </section>
      </PageContainer>
    </CommonLayout>
  );
}
