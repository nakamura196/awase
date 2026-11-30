// 入口のテンプレートから、取りに行く URL と、viewer / xsl に渡す URL を組み立てる。
import { expandTemplate } from './uriTemplate';
import { resolveUrl, looksLikeUrl } from './url';
import { templateVariables } from './uriTemplate';
import type { DtsEntry } from './entry';

/** 既定の入口 */
export const DEFAULT_BASE = 'https://genji.ldas.jp/api/v2/dts';

function appendQuery(url: string, params: Record<string, string | number | undefined>): string {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue;
    if (!u.searchParams.has(k)) u.searchParams.set(k, String(v));
  }
  return u.href;
}

/** Collection を取りに行く URL。url が URL ならそれ、id ならテンプレートに入れる、無ければ根のコレクション */
export function collectionUrl(entry: DtsEntry, entryUrl: string, target: string | null, page?: string): string {
  if (target && looksLikeUrl(target)) return resolveUrl(target, entryUrl);
  if (!entry.collection.includes('{')) {
    const base = resolveUrl(entry.collection, entryUrl);
    return appendQuery(base, { id: target ?? undefined, page });
  }
  return resolveUrl(expandTemplate(entry.collection, { id: target ?? undefined, page }), entryUrl);
}

/** 資料の Navigation を取りに行く URL。ref を渡すと、その単位とすぐ下の単位が返る。tree は引用構造の選択 */
export function navigationUrl(template: string, entryUrl: string, resource: string, ref?: string, tree?: string): string {
  if (!template.includes('{')) {
    const base = resolveUrl(template, entryUrl);
    const u = new URL(base);
    const hasResource = u.searchParams.has('resource') || u.searchParams.has('id') || pathNamesResource(u, resource);
    return appendQuery(base, { ...(hasResource ? {} : { id: resource }), ref, tree });
  }
  return resolveUrl(expandTemplate(template, { resource, ref, tree, down: 1 }), entryUrl);
}

/** 本文（TEI）を取る URL。ref を付けると、その単位だけ。mediaType はテンプレートが受けるときだけ付く */
export function documentUrl(
  template: string,
  entryUrl: string,
  resource: string,
  ref?: string,
  tree?: string,
  mediaType?: string,
): string {
  if (!template.includes('{')) {
    const base = resolveUrl(template, entryUrl);
    const u = new URL(base);
    const hasResource = u.searchParams.has('resource') || u.searchParams.has('id') || pathNamesResource(u, resource);
    return appendQuery(base, { ...(hasResource ? {} : { id: resource }), ref, tree });
  }
  return resolveUrl(expandTemplate(template, { resource, ref, tree, mediaType }), entryUrl);
}

/** 画面の url に書く値。Collection の窓口のテンプレートを展開した絶対 URL（無ければ id） */
export function nodeTarget(node: { id: string; collection?: string }, entryUrl: string): string {
  if (!node.collection) return node.id;
  return resolveUrl(expandTemplate(node.collection, {}), entryUrl);
}

/**
 * ブラウザで中身を読める形で本文を取るときの mediaType。
 * サーバが返せる形（mediaTypes）を書いていて、そこに application/xml が無ければ付けない
 * （付けると「その形は無い」と 404 になる。史料編纂所の DTS は application/tei+xml だけ）
 */
export function xmlMediaType(mediaTypes?: string[]): string | undefined {
  if (!mediaTypes || mediaTypes.length === 0) return 'application/xml';
  return mediaTypes.includes('application/xml') ? 'application/xml' : undefined;
}

/** URL の最後の区切り（拡張子を除く）が資料の id そのものか。静的な窓口（/cookbook/dts/navigation/<id>.json）では id を足さない */
function pathNamesResource(u: URL, resource: string): boolean {
  const last = decodeURIComponent(u.pathname.split('/').pop() ?? '');
  return last === resource || last.replace(/\.[^.]+$/, '') === resource;
}

/** 単位ごとに開けるのは、本文の窓口が ref を受けるときだけ（受けないと ref が落ちて、資料全体が開く） */
export function canOpenUnit(docTemplate: string): boolean {
  return templateVariables(docTemplate).includes('ref');
}
