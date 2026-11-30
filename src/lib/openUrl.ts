// The top page's single URL field: fetch what the user pasted and decide where it opens.
// A TEI/XML file opens in the viewer; a DTS entry point, collection, resource or navigation
// opens in the DTS browser (like an IIIF Collection in Kasane). Only `fetch` touches the network.
import { parseEntry } from './dts/entry';
import { isRecord, str } from './dts/json';

export type OpenTarget =
  | { kind: 'viewer'; u: string }
  | { kind: 'dts'; base: string; url?: string }
  | { kind: 'error'; reason: 'fetch' | 'status' | 'unknown' | 'dtsNoEntry'; status?: number };

type Fetcher = (url: string) => Promise<Response>;

// DTS 1.0 types other than the entry point. These need the entry point to be browsed.
const DTS_NODE_TYPES = new Set(['Collection', 'Resource', 'Navigation', 'dts:Collection', 'dts:Resource']);

function typeOf(json: Record<string, unknown>): string | undefined {
  const t = json['@type'] ?? json.type;
  return Array.isArray(t) ? str(t[0]) : str(t);
}

/** An entry point: not one of the other DTS types, and it has the endpoint templates */
function isEntry(json: unknown): boolean {
  if (!isRecord(json)) return false;
  const type = typeOf(json);
  if (type && DTS_NODE_TYPES.has(type)) return false;
  return parseEntry(json) !== null;
}

/** Parse the body as JSON if it looks like JSON; otherwise undefined */
function asJson(text: string): unknown {
  const s = text.trimStart();
  if (!s.startsWith('{') && !s.startsWith('[')) return undefined;
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

/** XML is anything whose first non-space character opens a tag (<?xml, <TEI, <!-- …) */
function looksLikeXml(text: string): boolean {
  return text.trimStart().startsWith('<');
}

/**
 * Places where the entry point of a DTS collection URL may be: the same path without the query,
 * then each parent path. `…/api/dts/collection?id=x` → `…/api/dts/collection`, `…/api/dts`, `…/api`, …
 * DTS has no link from a collection back to its entry point, so this is a guess; callers try them in order.
 */
export function entryCandidates(url: string, max = 5): string[] {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return [];
  }
  const out: string[] = [];
  const segments = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  const start = u.search ? segments.length : segments.length - 1;
  for (let n = start; n >= 0 && out.length < max; n--) {
    const path = '/' + segments.slice(0, n).join('/');
    const candidate = `${u.origin}${path}`;
    if (candidate !== url) out.push(candidate);
  }
  return out;
}

async function getText(fetcher: Fetcher, url: string): Promise<{ ok: true; text: string; url: string; type: string } | { ok: false; status?: number }> {
  try {
    const res = await fetcher(url);
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, text: await res.text(), url: res.url || url, type: res.headers.get('content-type') ?? '' };
  } catch {
    return { ok: false };
  }
}

/** Decide where the pasted URL opens. */
export async function classifyUrl(input: string, fetcher: Fetcher = (u) => fetch(u)): Promise<OpenTarget> {
  const url = input.trim();
  const got = await getText(fetcher, url);
  if (!got.ok) return got.status ? { kind: 'error', reason: 'status', status: got.status } : { kind: 'error', reason: 'fetch' };

  const json = /json/i.test(got.type) || !looksLikeXml(got.text) ? asJson(got.text) : undefined;
  if (json === undefined) {
    // Everything that parses as XML goes to the viewer; it reports its own errors (not TEI, broken XML)
    return looksLikeXml(got.text) || /xml/i.test(got.type) ? { kind: 'viewer', u: url } : { kind: 'error', reason: 'unknown' };
  }
  if (!isRecord(json)) return { kind: 'error', reason: 'unknown' };

  // Look at @type first: DTS 1.0 collections and resources also carry a `collection` template,
  // so parseEntry alone would take them for an entry point
  const type = typeOf(json);
  if (!type || !DTS_NODE_TYPES.has(type)) {
    // Keep the URL as typed (not the redirected one) so that shared links stay readable
    return isEntry(json) ? { kind: 'dts', base: url } : { kind: 'error', reason: 'unknown' };
  }
  for (const candidate of entryCandidates(got.url)) {
    const e = await getText(fetcher, candidate);
    if (e.ok && isEntry(asJson(e.text))) return { kind: 'dts', base: candidate, url };
  }
  return { kind: 'error', reason: 'dtsNoEntry' };
}
