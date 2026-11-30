'use client';

import { useTranslations } from 'next-intl';

export default function StatusBadge({ status }: { status: 'supported' | 'unsupported' }) {
  const t = useTranslations('Cookbook');
  const ok = status === 'supported';
  return (
    <span
      data-testid="recipe-status"
      data-status={status}
      className={`text-xs px-2 py-0.5 rounded-full border ${
        ok
          ? 'border-[var(--ds-primary)] text-[var(--ds-primary)]'
          : 'border-[var(--ds-border)] text-[var(--ds-fg-muted)]'
      }`}
    >
      {ok ? t('supported') : t('unsupported')}
    </span>
  );
}
