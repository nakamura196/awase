'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import PageHero from '@/components/layout/PageHero';
import Panel from '@/components/layout/Panel';
import UseCaseCard from '@/components/usecases/UseCaseCard';
import { USE_CASES, USE_CASE_FEATURES, byNewest, type UseCaseFeature } from '@/lib/usecases';

type Order = 'default' | 'newest';

export default function UseCasesContent() {
  const t = useTranslations('UseCases');
  const locale = useLocale() === 'en' ? 'en' : 'ja';
  const [feature, setFeature] = useState<UseCaseFeature | null>(null);
  const [order, setOrder] = useState<Order>('default');

  // 札は、どれかの例に付いているものだけを、決めてある順に出す
  const count = (f: UseCaseFeature) => USE_CASES.filter((u) => u.features.includes(f)).length;
  const features = USE_CASE_FEATURES.filter((f) => count(f) > 0);
  const filtered = feature ? USE_CASES.filter((u) => u.features.includes(feature)) : USE_CASES;
  const items = order === 'newest' ? byNewest(filtered) : filtered;

  // Selected = blue frame and pale blue fill (guideline: no colourful round badges)
  const chip = (active: boolean) =>
    `rounded-md border px-3 py-1 text-sm ${
      active
        ? 'border-[var(--aw-link)] bg-[var(--aw-link)]/10 font-medium text-[var(--aw-link)]'
        : 'border-[var(--aw-panel-border)] bg-[var(--aw-panel)] text-[var(--ds-fg)] hover:border-[var(--aw-link)]'
    }`;

  return (
    <CommonLayout>
      <PageHero title={t('title')} sub={t('lead')} />
      <PageContainer className="space-y-5">
        {/* Filter bar: one white panel with the feature tags */}
        <Panel className="px-4 py-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('filter')}>
            <button
              type="button"
              className={chip(feature === null)}
              aria-pressed={feature === null}
              onClick={() => setFeature(null)}
            >
              {t('all')} ({USE_CASES.length})
            </button>
            {features.map((f) => (
              <button
                key={f}
                type="button"
                className={chip(feature === f)}
                aria-pressed={feature === f}
                onClick={() => setFeature(f)}
              >
                {t(`features.${f}`)} ({count(f)})
              </button>
            ))}
          </div>
        </Panel>
        <Panel as="section">
          {/* Count and order bar, then one use case per row */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--aw-panel-border)] px-4 py-2.5 text-sm">
            <span data-testid="usecases-count">{t('shown', { count: items.length })}</span>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('sort')}>
              <span className="text-[var(--ds-fg-muted)]">{t('sort')}:</span>
              {(['default', 'newest'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  className={chip(order === o)}
                  aria-pressed={order === o}
                  onClick={() => setOrder(o)}
                >
                  {t(o === 'default' ? 'sortDefault' : 'sortNewest')}
                </button>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-[var(--aw-panel-border)]">
            {items.map((u) => (
              <li key={u.id}>
                <UseCaseCard useCase={u} locale={locale} />
              </li>
            ))}
          </ul>
        </Panel>
      </PageContainer>
    </CommonLayout>
  );
}
