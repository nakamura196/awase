'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Block, PageTitle, Summary, TitleBand, buttonClass } from '@nakamura196/react-ui';
import { Link } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import CopyLinkButton from '@/components/page/CopyLinkButton';
import UseCaseMedia from '@/components/usecases/UseCaseMedia';
import { newsAboutUseCase } from '@/lib/news';
import { USE_CASES, hrefOf, sourcesOf, thumbnailOf, usecaseById } from '@/lib/usecases';

const linkClass = 'text-[var(--ds-primary)] hover:underline';

// /usecases/<id>: ユースケース 1 件。URL を共有する先として、題名・札・動画・説明・リンク・ほかの例を出す
export default function UseCaseDetailContent({ id }: { id: string }) {
  const t = useTranslations('UseCases');
  const locale = useLocale() === 'en' ? 'en' : 'ja';
  const u = usecaseById(id);
  if (!u) return null;

  const others = USE_CASES.filter((x) => x.id !== u.id);
  const news = newsAboutUseCase(u.id);
  const sourceLabel = u.open.page === 'compare' ? t('manifest') : u.open.page === 'dts' ? t('endpoint') : t('sourceXml');

  return (
    <CommonLayout>
      {/* Trial of ldas-design-system v0.7.0 (TitleBand / PageTitle / Summary / Block) */}
      <TitleBand>
        <PageTitle
          back={{ href: '/usecases', label: t('back') }}
          LinkComponent={Link}
          title={u.title[locale]}
          meta={<time dateTime={u.added}>{u.added}</time>}
        />
      </TitleBand>
      <PageContainer width="text" className="space-y-8">
        <Summary
          className="!mt-0"
          items={[
            {
              label: t('summaryFeatures'),
              value: <span data-testid="usecase-features">{u.features.map((f) => t(`features.${f}`)).join(' · ')}</span>,
            },
            { label: t('summaryScreen'), value: t(`screens.${u.open.page}`) },
          ]}
        />

        <UseCaseMedia useCase={u} locale={locale} />

        <p className="leading-relaxed text-[var(--ds-fg)]">{u.note[locale]}</p>

        <div className="flex flex-wrap items-center gap-4 text-sm">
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

        <div className="flex flex-wrap items-center gap-3">
          <Link href={hrefOf(u.open)} className={buttonClass('primary', 'md')}>
            {t('open')}
          </Link>
          <CopyLinkButton label={t('copyLink')} done={t('copied')} />
        </div>

        {news.length > 0 && (
          <Block title={t('newsHeading')} count={t('shown', { count: news.length })}>
            <ul className="space-y-1 text-sm">
              {news.map((n) => (
                <li key={n.id}>
                  <Link href={`/news/${n.id}`} className={linkClass}>
                    {n.title[locale]}
                  </Link>
                  <time className="ml-2 tabular-nums text-[var(--ds-fg-muted)]">{n.date}</time>
                </li>
              ))}
            </ul>
          </Block>
        )}

        <Block title={t('others')} count={t('shown', { count: others.length })}>
          <ul className="grid gap-4 sm:grid-cols-2">
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/usecases/${o.id}`} className="group block space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しなので next/image の最適化は使えない */}
                  <img
                    src={thumbnailOf(o, locale)}
                    alt=""
                    loading="lazy"
                    className="w-full rounded-lg border border-[var(--ds-border)]"
                  />
                  <span className="block text-sm text-[var(--ds-primary)] group-hover:underline">
                    {o.title[locale]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Block>
      </PageContainer>
    </CommonLayout>
  );
}
