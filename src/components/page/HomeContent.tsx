'use client';

import { useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import PageHero from '@/components/layout/PageHero';
import Panel from '@/components/layout/Panel';
import UseCaseClip from '@/components/usecases/UseCaseClip';
import OpenUrlForm from '@/components/page/OpenUrlForm';
import { VideoEmbed } from '@nakamura196/react-ui';
import { NEWS, NEWS_ON_HOME } from '@/lib/news';
import { FEATURED_USE_CASES, USE_CASES, clipOf, hrefOf, thumbnailOf } from '@/lib/usecases';
import { localizedUrl, type Locale } from '@/lib/locale';
import { resolveLegacyRedirect } from '@/lib/viewerParams';

const SCREENS = [
  { key: 'compare', href: '/compare', ready: true },
  { key: 'dts', href: '/dts', ready: true },
] as const;

export default function HomeContent() {
  const t = useTranslations('Home');
  const tNews = useTranslations('News');
  const locale = useLocale();
  const lang: Locale = locale === 'en' ? 'en' : 'ja';

  // 旧ビューア形式の URL（/?u=... や /#/v2?u=...、/[locale]/?base=... など）でトップに来たときは、対応する画面へ移す
  useEffect(() => {
    const { search, hash } = window.location;
    const legacy = resolveLegacyRedirect(search, hash);
    if (legacy) {
      window.location.replace(localizedUrl(lang, legacy.path, legacy.search));
    }
  }, [lang]);

  // お知らせは content/news/<id>.md（src/lib/news.ts が読む）。トップには新しいものから NEWS_ON_HOME 件
  const newsItems = NEWS.slice(0, NEWS_ON_HOME).map((n) => ({
    date: n.date,
    title: n.title[lang],
    href: `/news/${n.id}`,
  }));

  const head = 'flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--aw-panel-border)] px-4 py-2.5';
  const link = 'text-[var(--aw-link)] hover:underline';

  return (
    <CommonLayout>
      <PageHero
        title={<span className="text-3xl md:text-4xl [font-family:var(--ds-font-serif)]">{t('title')}</span>}
        sub={
          <>
            <p className="text-base md:text-lg text-white">{t('subtitle')}</p>
            <p className="mt-1">{t('intro')}</p>
          </>
        }
      />
      <PageContainer className="space-y-6">
        {/* First row: open a URL, and the introduction video next to it on wide screens */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel as="section" className="flex flex-col justify-center px-5 py-6">
            <OpenUrlForm />
          </Panel>
          <Panel as="section" className="overflow-hidden p-0 [&>*]:max-w-none [&>*]:rounded-none [&>*]:border-0 [&>*]:shadow-none">
            <VideoEmbed videoId={lang === 'en' ? '18SnJHq1wqc' : 'kEi11XHVg-I'} title={t('title')} />
          </Panel>
        </div>

        <Panel as="section">
          <h2 className={`${head} text-base font-semibold`}>{t('screens')}</h2>
          <ul className="divide-y divide-[var(--aw-panel-border)]">
            {SCREENS.map((s) => (
              <li key={s.key}>
                <Link
                  href={s.href}
                  className="group flex items-center justify-between gap-4 px-4 py-3 hover:bg-[var(--aw-page)]"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-[var(--aw-link)] group-hover:underline">{t(`${s.key}Title`)}</span>
                    <span className="mt-0.5 block text-sm text-[var(--ds-fg-muted)]">{t(`${s.key}Description`)}</span>
                    {!s.ready && <span className="mt-1 block text-xs text-[var(--ds-fg-muted)]">{t('comingSoon')}</span>}
                  </span>
                  <span aria-hidden="true" className="text-[var(--ds-fg-muted)] group-hover:text-[var(--aw-link)]">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel as="section">
          <div className={head}>
            <h2 className="text-base font-semibold">{t('useCasesHeading')}</h2>
            <Link href="/usecases" className={`${link} text-sm`}>
              {t('useCasesAll', { count: USE_CASES.length })} →
            </Link>
          </div>
          <p className="px-4 pt-3 text-sm text-[var(--ds-fg-muted)]">{t('useCasesLead')}</p>
          {/* Pictures, not text cards: the shape of each example is the cue (guideline 1c-5) */}
          <ul className="grid grid-cols-1 gap-4 p-4 text-left sm:grid-cols-2 md:grid-cols-3">
            {FEATURED_USE_CASES.map((u) => (
              <li key={u.id}>
                <Link
                  href={hrefOf(u.open)}
                  className="group block h-full overflow-hidden rounded-md border border-[var(--aw-panel-border)] hover:border-[var(--aw-link)]"
                >
                  {u.clip ? (
                    <UseCaseClip src={clipOf(u, lang)} poster={thumbnailOf(u, lang)} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- 静的書き出しなので next/image の最適化は使えない
                    <img
                      src={thumbnailOf(u, lang)}
                      alt=""
                      width={640}
                      height={400}
                      loading="lazy"
                      className="w-full aspect-[16/10] object-cover bg-[var(--ds-surface-2)]"
                    />
                  )}
                  <span className="block p-3">
                    <span className="block text-sm font-medium text-[var(--aw-link)] group-hover:underline">
                      {u.headline?.[lang] ?? u.title[lang]}
                    </span>
                    {u.headline ? (
                      <span className="mt-1 block text-xs text-[var(--ds-fg-muted)]">{u.title[lang]}</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel as="section">
          <div className={head}>
            <h2 className="text-base font-semibold">{tNews('heading')}</h2>
            <Link href="/news" className={`${link} text-sm`}>
              {tNews('viewAll')} →
            </Link>
          </div>
          {newsItems.length === 0 ? (
            <p className="px-4 py-3 text-sm text-[var(--ds-fg-muted)]">{tNews('empty')}</p>
          ) : (
            <ul className="divide-y divide-[var(--aw-panel-border)]">
              {newsItems.map((n) => (
                <li key={n.href} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-6">
                  <time className="shrink-0 text-sm tabular-nums text-[var(--ds-fg-muted)]">{n.date}</time>
                  <Link href={n.href} className={link}>
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </PageContainer>
    </CommonLayout>
  );
}
