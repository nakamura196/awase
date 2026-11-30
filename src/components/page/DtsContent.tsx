'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/routing';
import CommonLayout from '@/components/layout/Common';
import PageHero from '@/components/layout/PageHero';
import Panel from '@/components/layout/Panel';
import { fetchJson } from '@/lib/dts/fetch';
import { parseEntry, type DtsEntry } from '@/lib/dts/entry';
import { parseCollection, parseNavigationResource, type DtsCollection, type DtsNode } from '@/lib/dts/collection';
import { buildTree, parseNavigation, shortLabel, type CitableUnit, type UnitNode } from '@/lib/dts/navigation';
import { canOpenUnit, collectionUrl, documentUrl, navigationUrl, nodeTarget, xmlMediaType, DEFAULT_BASE } from '@/lib/dts/urls';
import { nextPage } from '@/lib/dts/json';
import { resolveUrl } from '@/lib/dts/url';
import DtsMetadata from '@/components/dts/DtsMetadata';

// URL で受け取るパラメータ（docs/notes/dts.md）。base は入口、url は開くコレクションか資料、tree は資料の引用構造
export const DTS_PARAMS = ['base', 'url', 'tree'] as const;

export const DTS_EXAMPLES = [
  {
    key: 'exampleKoui',
    descKey: 'exampleKouiDesc',
    url: DEFAULT_BASE,
  },
  {
    key: 'exampleDracor',
    descKey: 'exampleDracorDesc',
    url: 'https://dracor.org/api/v1/dts',
  },
  {
    key: 'exampleAlpheios',
    descKey: 'exampleAlpheiosDesc',
    url: 'https://texts.alpheios.net/api/dts',
  },
  {
    key: 'examplePerseids',
    descKey: 'examplePerseidsDesc',
    url: 'https://dts.perseids.org/',
  },
  {
    key: 'exampleEdh',
    descKey: 'exampleEdhDesc',
    url: 'https://edh.ub.uni-heidelberg.de/api/dts/',
  },
] as const;

type Failure = 'entry' | 'collection' | 'notDts';
type State =
  | { status: 'loading' }
  | { status: 'error'; kind: Failure; code?: number }
  | { status: 'ready'; entry: DtsEntry; entryUrl: string; collection: DtsCollection; collectionUrl: string };

/** この画面の中の移動（base は既定のときは書かない） */
function dtsHref(base: string, url: string | null, tree?: string) {
  const query: Record<string, string> = {};
  if (base !== DEFAULT_BASE) query.base = base;
  if (url) query.url = url;
  if (tree) query.tree = tree;
  return { pathname: '/dts' as const, query };
}

function ErrorMessage({ kind, code }: { kind: Failure; code?: number }) {
  const t = useTranslations('Dts');
  const text =
    kind === 'notDts' ? t('errorNotDts') : code ? t('errorStatus', { status: code }) : t('errorFetch');
  const lead = kind === 'collection' ? t('errorCollection') : t('errorEntry');
  return (
    <p role="alert" className="rounded-md border border-[var(--aw-panel-border)] bg-[var(--aw-panel)] px-4 py-3 text-sm">
      {lead} {text}
    </p>
  );
}

// When an entry point is given (a shared link, or a collection opened from it), the full form
// only takes room above the list. Show the entry point on one line; "Change" brings the form back.
function BaseSummary({ base }: { base: string }) {
  const t = useTranslations('Dts');
  const [editing, setEditing] = useState(false);
  if (editing) return <BaseForm base={base} />;
  return (
    <p data-testid="dts-base-summary" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-[var(--aw-panel-border)] bg-[var(--aw-panel)] px-4 py-2.5 text-sm text-[var(--ds-fg-muted)]">
      <span>{t('baseCurrent')}:</span>
      <span className="min-w-0 font-mono break-all text-[var(--ds-fg)]">{base}</span>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="text-[var(--aw-link)] hover:underline"
      >
        {t('baseChange')}
      </button>
    </p>
  );
}

function BaseForm({ base }: { base: string }) {
  const t = useTranslations('Dts');
  const router = useRouter();
  // 呼び出し側で key={base} を付けて、base が変わったら作り直す
  const [value, setValue] = useState(base);
  return (
    <form
      className="mx-auto flex w-full max-w-2xl gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = value.trim();
        if (v) router.push(dtsHref(v, null));
      }}
    >
      <input
        type="url"
        aria-label={t('baseLabel')}
        placeholder={DEFAULT_BASE}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="min-w-0 flex-1 rounded-md border border-[var(--aw-panel-border)] bg-[var(--aw-panel)] px-3 py-2 font-mono text-sm focus:border-[var(--aw-link)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-ring)]"
      />
      <button type="submit" className="shrink-0 rounded-md bg-[var(--ds-blue-800)] px-5 py-2 text-sm font-medium text-white hover:bg-[var(--ds-blue-900)] dark:bg-[var(--ds-blue-700)] dark:hover:bg-[var(--ds-blue-600)]">
        {t('open')}
      </button>
    </form>
  );
}

function Breadcrumbs({ base, collection, entryUrl }: { base: string; collection: DtsCollection; entryUrl: string }) {
  const t = useTranslations('Dts');
  return (
    <nav aria-label={t('breadcrumbs')} className="flex flex-wrap items-center gap-1 text-sm text-[var(--ds-fg-muted)]">
      <Link href={dtsHref(base, null)} className="text-[var(--aw-link)] hover:underline">
        {t('root')}
      </Link>
      {collection.parents.map((p) => (
        <span key={p.id} className="flex items-center gap-1">
          <span aria-hidden>/</span>
          <Link href={dtsHref(base, nodeTarget(p, entryUrl))} className="text-[var(--aw-link)] hover:underline">
            {p.title}
          </Link>
        </span>
      ))}
      {collection.id !== 'default' && (
        <>
          <span aria-hidden>/</span>
          <span className="text-[var(--ds-fg)]">{collection.title}</span>
        </>
      )}
    </nav>
  );
}

function MemberList({
  base,
  members,
  entryUrl,
}: {
  base: string;
  members: DtsNode[];
  entryUrl: string;
}) {
  const t = useTranslations('Dts');
  return (
    <ul className="divide-y divide-[var(--aw-panel-border)]">
      {members.map((m) => (
        <li key={m.id}>
          <Link
            href={dtsHref(base, nodeTarget(m, entryUrl))}
            className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-[var(--aw-page)]"
          >
            <span className="min-w-0">
              <span className="font-medium text-[var(--aw-link)]">{m.title}</span>
              {m.description && m.description !== m.title && (
                <span className="mt-0.5 block text-sm text-[var(--ds-fg-muted)] line-clamp-2">{m.description}</span>
              )}
            </span>
            {/* Type and size as plain text on the right, not badges (guideline, section 2) */}
            <span className="shrink-0 text-right text-xs leading-5 text-[var(--ds-fg-muted)]">
              {m.type === 'Resource' ? t('typeResource') : t('typeCollection')}
              {m.totalChildren > 0 && <span className="block">{t('children', { count: m.totalChildren })}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const linkCls = 'rounded border border-[var(--aw-panel-border)] px-2 py-0.5 text-xs text-[var(--aw-link)] hover:bg-[var(--aw-page)]';

/** DTS の応答そのもの（JSON・XML）を新しいタブで開く */
function RawLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkCls}>
      {label}
    </a>
  );
}

/**
 * 本文の入口。u は viewer / xsl に渡す URL、xml はブラウザで読める形（mediaType=application/xml）の URL。
 * download は資料全体のファイル（Resource の download）。無ければ、xml と違うときだけ u を出す
 */
function OpenLinks({ u, xml, download }: { u: string; xml: string; download?: string }) {
  const t = useTranslations('Dts');
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Link href={{ pathname: '/viewer', query: { u } }} className={linkCls}>
        {t('openViewer')}
      </Link>
      <Link href={{ pathname: '/xsl', query: { u } }} className={linkCls}>
        {t('openXsl')}
      </Link>
      <RawLink href={xml} label={t('openXml')} />
      {download ? (
        <RawLink href={download} label={t('download')} />
      ) : (
        xml !== u && <RawLink href={u} label={t('download')} />
      )}
    </span>
  );
}

// Navigation を、ページ送りがあれば最大 10 ページまで続けて取る
async function loadUnits(url: string, entryUrl: string): Promise<CitableUnit[] | { error: number | undefined }> {
  const units: CitableUnit[] = [];
  let next: string | undefined = url;
  for (let i = 0; next && i < 10; i++) {
    const res = await fetchJson(next);
    if (!res.ok) return { error: res.status };
    units.push(...parseNavigation(res.json));
    const np = nextPage(res.json);
    next = np ? resolveUrl(np, entryUrl) : undefined;
  }
  return units;
}

function UnitItem({
  unit,
  resource,
  entry,
  entryUrl,
  navTemplate,
  docTemplate,
  xmlType,
  tree,
}: {
  unit: UnitNode;
  resource: string;
  entry: DtsEntry;
  entryUrl: string;
  navTemplate: string;
  docTemplate: string;
  /** XML のリンクに付ける mediaType。サーバが返せないなら undefined（xmlMediaType） */
  xmlType?: string;
  tree?: string;
}) {
  const t = useTranslations('Dts');
  const [open, setOpen] = useState(false);
  const [children, setChildren] = useState<UnitNode[] | null>(unit.children.length ? unit.children : null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    if (children !== null) return;
    setBusy(true);
    const got = await loadUnits(navigationUrl(navTemplate, entryUrl, resource, unit.identifier, tree), entryUrl);
    setBusy(false);
    if (!Array.isArray(got)) return setFailed(true);
    // 応答には自分自身も入っている。直接の子だけを取る
    setChildren(got.filter((u) => u.parent === unit.identifier).map((u) => ({ ...u, children: [] })));
  }

  return (
    <li className="py-1">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={t('toggleUnits', { name: shortLabel(unit) })}
          className="w-5 text-[var(--ds-fg-muted)]"
        >
          {open ? '▾' : '▸'}
        </button>
        <span className="font-mono text-sm break-all">{shortLabel(unit)}</span>
        {/* 本文の窓口が ref を受けないと、単位のリンクも資料全体を開いてしまうので出さない */}
        {canOpenUnit(docTemplate) && (
          <OpenLinks
            u={documentUrl(docTemplate, entryUrl, resource, unit.identifier, tree)}
            xml={documentUrl(docTemplate, entryUrl, resource, unit.identifier, tree, xmlType)}
          />
        )}
      </div>
      {open && (
        <div className="ml-5">
          {busy && <p className="text-xs text-[var(--ds-fg-muted)]">{t('loading')}</p>}
          {failed && <p className="text-xs">{t('errorFetch')}</p>}
          {children && children.length === 0 && <p className="text-xs text-[var(--ds-fg-muted)]">{t('noChildren')}</p>}
          {children && children.length > 0 && (
            <ul>
              {children.map((c) => (
                <UnitItem
                  key={c.identifier}
                  unit={c}
                  resource={resource}
                  entry={entry}
                  entryUrl={entryUrl}
                  navTemplate={navTemplate}
                  docTemplate={docTemplate}
                  xmlType={xmlType}
                  tree={tree}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

/** 引用構造が複数あるとき（校異源氏物語の頁・行と和歌など）、どれでたどるかを選ぶ */
function TreeChooser({
  base,
  target,
  resource,
  tree,
}: {
  base: string;
  target: string | null;
  resource: DtsCollection;
  tree?: string;
}) {
  const t = useTranslations('Dts');
  const trees = resource.citationTrees;
  if (trees.length === 0) return null;
  if (trees.length === 1) {
    return (
      <p className="text-sm text-[var(--ds-fg-muted)]">
        {t('citationTrees')}: {trees[0].chain}
      </p>
    );
  }
  return (
    <nav aria-label={t('citationTrees')} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-[var(--ds-fg-muted)]">{t('citationTrees')}:</span>
      {trees.map((c) => {
        const active = (c.identifier ?? '') === (tree ?? '');
        return (
          <Link
            key={c.identifier ?? ''}
            href={dtsHref(base, target, c.identifier)}
            aria-current={active ? 'true' : undefined}
            className={`rounded border px-2 py-0.5 ${
              active
                ? 'border-[var(--aw-link)] bg-[var(--aw-link)]/10'
                : 'border-[var(--aw-panel-border)] hover:bg-[var(--aw-page)]'
            }`}
          >
            {c.description ?? c.identifier ?? c.chain}
            <span className="ml-1 font-mono text-xs text-[var(--ds-fg-muted)]">{c.chain}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ResourceView({
  base,
  target,
  resource,
  entry,
  entryUrl,
  tree,
}: {
  base: string;
  target: string | null;
  resource: DtsCollection;
  entry: DtsEntry;
  entryUrl: string;
  tree?: string;
}) {
  const t = useTranslations('Dts');
  const navTemplate = resource.navigation ?? entry.navigation;
  const docTemplate = resource.document ?? entry.document;
  const xmlType = xmlMediaType(resource.mediaTypes);
  const navUrl = navTemplate ? navigationUrl(navTemplate, entryUrl, resource.id, undefined, tree) : '';
  // 取り終えた引用構造と単位。tree を替えたら、取り直すまでは読み込み中に見せる
  const [loaded, setLoaded] = useState<{ url: string; units: UnitNode[] | null; error: boolean } | null>(null);
  const units = loaded?.url === navUrl ? loaded.units : null;
  const error = loaded?.url === navUrl && loaded.error;

  useEffect(() => {
    if (!navUrl) return;
    let alive = true;
    loadUnits(navUrl, entryUrl).then((got) => {
      if (!alive) return;
      if (Array.isArray(got)) setLoaded({ url: navUrl, units: buildTree(got), error: false });
      else setLoaded({ url: navUrl, units: null, error: true });
    });
    return () => {
      alive = false;
    };
  }, [navUrl, entryUrl]);

  return (
    <div className="space-y-5">
      <Panel className="space-y-3 px-4 py-3">
      {docTemplate && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t('wholeText')}</span>
          <OpenLinks
            u={documentUrl(docTemplate, entryUrl, resource.id)}
            xml={documentUrl(docTemplate, entryUrl, resource.id, undefined, undefined, xmlType)}
            download={resource.download ? resolveUrl(resource.download, entryUrl) : undefined}
          />
        </p>
      )}
      <TreeChooser base={base} target={target} resource={resource} tree={tree} />
      </Panel>
      <Panel as="section">
        <h2 className="flex flex-wrap items-center gap-2 border-b border-[var(--aw-panel-border)] px-4 py-2.5 text-base font-semibold">
          {t('units')}
          {navUrl && <RawLink href={navUrl} label={t('json')} />}
        </h2>
        {error && <p role="alert" className="px-4 py-3 text-sm">{t('errorNavigation')}</p>}
        {!error && units === null && <p className="px-4 py-3 text-sm text-[var(--ds-fg-muted)]">{t('loading')}</p>}
        {units && units.length === 0 && <p className="px-4 py-3 text-sm text-[var(--ds-fg-muted)]">{t('noUnits')}</p>}
        {units && units.length > 0 && (
          <ul key={tree ?? ''} className="divide-y divide-[var(--aw-panel-border)] px-4">
            {units.map((u) => (
              <UnitItem
                key={u.identifier}
                unit={u}
                resource={resource.id}
                entry={entry}
                entryUrl={entryUrl}
                navTemplate={navTemplate}
                docTemplate={docTemplate}
                xmlType={xmlType}
                tree={tree}
              />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

// 開く先（base と url）が変わったら作り直す。読み込み中の状態に戻すための key
// 以前の DTS Viewer（nakamura196/dts-viewer、アーカイブ済み）の「このサイトについて」とフッターの関連リンクを引き継ぐ
function AboutDts() {
  const t = useTranslations('Dts');
  const ja = useLocale() !== 'en';
  const links = [
    { label: t('linkSpec'), href: 'https://distributed-text-services.github.io/specifications/' },
    { label: t('linkKouiApi'), href: DEFAULT_BASE },
    {
      label: t('linkVideo'),
      href: ja ? 'https://www.youtube.com/watch?v=gFM5UsNn5dw' : 'https://www.youtube.com/watch?v=uypWo_qEcmA',
    },
    { label: t('linkOldRepo'), href: 'https://github.com/nakamura196/dts-viewer' },
  ];
  return (
    <Panel as="section" data-testid="dts-about" className="space-y-3 px-5 py-4 text-sm leading-relaxed">
      <h2 className="text-base font-semibold">{t('aboutTitle')}</h2>
      <p>{t('aboutDts')}</p>
      <p>{t('aboutScreen')}</p>
      <p className="text-[var(--ds-fg-muted)]">{t('aboutMoved')}</p>
      <h3 className="pt-2 font-semibold">{t('linksTitle')}</h3>
      <ul className="list-disc space-y-1 pl-5">
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-[var(--aw-link)] underline">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function DtsScreen() {
  const search = useSearchParams();
  const given = search.get('base')?.trim();
  const base = given || DEFAULT_BASE;
  const target = search.get('url')?.trim() || null;
  const tree = search.get('tree')?.trim() || undefined;
  // 見本と DTS の説明は、入口を指定せずに来たとき（この画面の入口）だけ出す
  const intro = !given && !target;
  return <DtsBody key={`${base}\n${target ?? ''}`} base={base} target={target} tree={tree} intro={intro} />;
}

function DtsBody({ base, target, tree, intro }: { base: string; target: string | null; tree?: string; intro: boolean }) {
  const t = useTranslations('Dts');
  const router = useRouter();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [more, setMore] = useState<{ members: DtsNode[]; next?: string } | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const e = await fetchJson(base);
      if (!alive) return;
      if (!e.ok) return setState({ status: 'error', kind: 'entry', code: e.status });
      const entry = parseEntry(e.json);
      if (!entry) return setState({ status: 'error', kind: 'notDts' });
      const url = collectionUrl(entry, e.url, target);
      const c = await fetchJson(url);
      if (!alive) return;
      if (!c.ok) return setState({ status: 'error', kind: 'collection', code: c.status });
      // 以前の DTS Viewer は url に Navigation の URL を書いていた。その資料の Collection に置き換えて開き直す
      const nav = parseNavigationResource(c.json, c.url);
      if (nav) return router.replace(dtsHref(base, nodeTarget(nav.resource, e.url), tree ?? nav.tree));
      const collection = parseCollection(c.json);
      if (!collection) return setState({ status: 'error', kind: 'notDts' });
      setState({ status: 'ready', entry, entryUrl: e.url, collection, collectionUrl: c.url });
      const np = nextPage(c.json);
      if (np) setMore({ members: [], next: resolveUrl(np, c.url) });
    })();
    return () => {
      alive = false;
    };
  }, [base, target, tree, router]);

  async function loadMore() {
    if (!more?.next) return;
    setMoreBusy(true);
    const res = await fetchJson(more.next);
    setMoreBusy(false);
    const page = res.ok ? parseCollection(res.json) : null;
    if (!res.ok || !page) return setMore({ ...more, next: undefined });
    const np = nextPage(res.json);
    setMore({ members: [...more.members, ...page.members], next: np ? resolveUrl(np, res.url) : undefined });
  }

  const members = state.status === 'ready' ? [...state.collection.members, ...(more?.members ?? [])] : [];
  return (
    <CommonLayout portal>
      <PageHero title={t('title')} sub={t('lead')} />
      <div className="container mx-auto space-y-5 px-4 py-8">
        {intro || state.status === 'error' ? (
          <BaseForm key={base} base={base} />
        ) : (
          <BaseSummary key={base} base={base} />
        )}

        {/* 読み込みに失敗したときは、別の入口を選べるよう見本を出す */}
        {(intro || state.status === 'error') && (
          <Panel as="section" data-testid="dts-examples">
            <h2 className="border-b border-[var(--aw-panel-border)] px-4 py-2.5 text-base font-semibold">{t('examples')}</h2>
            <ul className="divide-y divide-[var(--aw-panel-border)]">
              {DTS_EXAMPLES.map((item) => {
                const isActive = base.replace(/\/+$/, '') === item.url.replace(/\/+$/, '');
                return (
                  <li key={item.key}>
                    <Link
                      href={dtsHref(item.url, null)}
                      data-testid="dts-example-link"
                      aria-current={isActive ? 'true' : undefined}
                      className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6 ${
                        isActive ? 'bg-[var(--aw-link)]/10' : 'hover:bg-[var(--aw-page)]'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="font-medium text-[var(--aw-link)]">{t(item.key)}</span>
                        <span className="mt-0.5 block text-sm text-[var(--ds-fg-muted)]">{t(item.descKey)}</span>
                      </span>
                      <span className="min-w-0 truncate font-mono text-xs text-[var(--ds-fg-muted)] sm:max-w-[45%] sm:pt-1 sm:text-right">
                        {item.url}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}
        {state.status === 'loading' && <p className="text-sm text-[var(--ds-fg-muted)]">{t('loading')}</p>}
        {state.status === 'error' && <ErrorMessage kind={state.kind} code={state.code} />}
        {state.status === 'ready' && (
          <>
            <Breadcrumbs base={base} collection={state.collection} entryUrl={state.entryUrl} />
            <Panel as="section" className="space-y-2 px-5 py-4">
              <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold [font-family:var(--ds-font-serif)]">
                {state.collection.title}
                <RawLink href={state.collectionUrl} label={t('json')} />
              </h2>
              {state.collection.description && state.collection.description !== state.collection.title && (
                <p className="text-sm text-[var(--ds-fg-muted)]">{state.collection.description}</p>
              )}
              <DtsMetadata fields={state.collection.dublinCore} />
            </Panel>
            {state.collection.type === 'Resource' ? (
              <ResourceView
                base={base}
                target={target}
                resource={state.collection}
                entry={state.entry}
                entryUrl={state.entryUrl}
                tree={tree}
              />
            ) : (
              <Panel as="section">
                {/* Count bar: what the list holds and how many, before the rows */}
                <h2 className="flex items-baseline justify-between gap-2 border-b border-[var(--aw-panel-border)] px-4 py-2.5 text-base font-semibold">
                  {t('members')}
                  <span className="text-sm font-normal text-[var(--ds-fg-muted)]">
                    {t('children', { count: state.collection.totalChildren || state.collection.members.length })}
                  </span>
                </h2>
                {members.length === 0 && more === null ? (
                  <p className="px-4 py-3 text-sm text-[var(--ds-fg-muted)]">{t('noMembers')}</p>
                ) : (
                  <MemberList base={base} members={members} entryUrl={state.entryUrl} />
                )}
                {more?.next && (
                  <div className="border-t border-[var(--aw-panel-border)] px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={loadMore}
                      disabled={moreBusy}
                      className="rounded-md border border-[var(--aw-panel-border)] px-4 py-1.5 text-sm hover:bg-[var(--aw-page)]"
                    >
                      {moreBusy ? t('loading') : t('loadMore')}
                    </button>
                  </div>
                )}
              </Panel>
            )}
          </>
        )}
        {intro && <AboutDts />}
      </div>
    </CommonLayout>
  );
}

export default function DtsContent() {
  // useSearchParams は静的書き出しでは Suspense の中で使う
  return (
    <Suspense fallback={null}>
      <DtsScreen />
    </Suspense>
  );
}
