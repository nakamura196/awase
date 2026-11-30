'use client';

// The top page's single input: a TEI/XML URL opens in the viewer, a DTS URL in the DTS browser.
// The URL is fetched once here to tell which (src/lib/openUrl.ts).
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import { buttonClass } from '@nakamura196/react-ui';
import { classifyUrl, type OpenTarget } from '@/lib/openUrl';

type ErrorTarget = Extract<OpenTarget, { kind: 'error' }>;

// One TEI/XML file and one DTS entry point from the same work, so the two kinds are easy to compare
export const OPEN_EXAMPLES = [
  { key: 'exampleTei', url: 'https://tei-eaj.github.io/koui/data/01_with_wit_images.xml' },
  { key: 'exampleDts', url: 'https://genji.ldas.jp/api/v2/dts' },
] as const;

export default function OpenUrlForm() {
  const t = useTranslations('Home');
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorTarget | 'invalid' | null>(null);

  async function openValue(raw: string) {
    const value = raw.trim();
    try {
      new URL(value);
    } catch {
      return setError('invalid');
    }
    setError(null);
    setBusy(true);
    const target = await classifyUrl(value);
    setBusy(false);
    if (target.kind === 'viewer') return router.push({ pathname: '/viewer', query: { u: target.u } });
    if (target.kind === 'dts') {
      return router.push({ pathname: '/dts', query: target.url ? { base: target.base, url: target.url } : { base: target.base } });
    }
    setError(target);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    void openValue(url);
  }

  // An example puts its URL in the box (so the kind of URL is visible) and opens it
  function openExample(value: string) {
    setUrl(value);
    void openValue(value);
  }

  const message =
    error === null
      ? null
      : error === 'invalid'
        ? t('openInvalid')
        : error.reason === 'status'
          ? t('openErrorStatus', { status: error.status ?? 0 })
          : error.reason === 'fetch'
            ? t('openErrorFetch')
            : error.reason === 'dtsNoEntry'
              ? t('openErrorDtsNoEntry')
              : t('openErrorUnknown');

  return (
    <div className="max-w-xl mx-auto">
      <h2 className="mb-2 text-center text-xl font-bold text-[var(--ds-fg)]" style={{ fontFamily: 'var(--ds-font-serif)' }}>
        {t('openTitle')}
      </h2>
      <p className="mb-4 text-center text-sm text-[var(--ds-fg-muted)]">{t('openLead')}</p>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-start" data-testid="home-open-form">
        <div className="flex-1">
          <label className="sr-only" htmlFor="home-open-url">
            {t('openLabel')}
          </label>
          <input
            id="home-open-url"
            type="text"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…/tei.xml, https://…/api/dts"
            className="w-full px-4 py-2 rounded-md border border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-fg)] placeholder-[var(--ds-fg-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-ring)]"
          />
          {message && (
            <p role="alert" data-testid="home-open-error" className="mt-2 text-sm text-red-600 dark:text-red-400">
              {message}
            </p>
          )}
        </div>
        <button type="submit" disabled={busy} className={buttonClass('primary', 'md', 'w-full sm:w-auto shrink-0')}>
          {busy ? t('opening') : t('open')}
        </button>
      </form>
      <p className="mt-3 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1 text-sm" data-testid="home-open-examples">
        <span className="text-[var(--ds-fg-muted)]">{t('openExamples')}</span>
        {OPEN_EXAMPLES.map((ex) => (
          <button
            key={ex.key}
            type="button"
            disabled={busy}
            onClick={() => openExample(ex.url)}
            title={ex.url}
            className="text-[var(--aw-link)] hover:underline disabled:opacity-50"
          >
            {t(ex.key)}
          </button>
        ))}
      </p>
    </div>
  );
}
