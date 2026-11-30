'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import PageHero from '@/components/layout/PageHero';
import Panel from '@/components/layout/Panel';
import { NEWS } from '@/lib/news';

// /news: every news item, one per row in one panel. Each goes to its page (/news/<id>)
export default function NewsListContent() {
  const t = useTranslations('News');
  const locale = useLocale() === 'en' ? 'en' : 'ja';

  return (
    <CommonLayout>
      <PageHero title={t('heading')} sub={t('listLead')} />
      <PageContainer>
        <Panel as="ul" className="divide-y divide-[var(--aw-panel-border)]">
          {NEWS.map((n) => (
            <li key={n.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-6">
              <time className="shrink-0 text-sm tabular-nums text-[var(--ds-fg-muted)]">{n.date}</time>
              <Link href={`/news/${n.id}`} className="text-[var(--aw-link)] hover:underline">
                {n.title[locale]}
              </Link>
            </li>
          ))}
        </Panel>
      </PageContainer>
    </CommonLayout>
  );
}
