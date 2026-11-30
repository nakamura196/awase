import { describe, expect, it } from 'vitest';
import { classifyUrl, entryCandidates } from './openUrl';
import entry from './dts/fixtures/entry.json';
import collection from './dts/fixtures/collection-root.json';

type Body = { body: string; type?: string; status?: number };

function fakeFetch(routes: Record<string, Body>) {
  const seen: string[] = [];
  const fetcher = async (url: string) => {
    seen.push(url);
    const r = routes[url];
    if (!r) return new Response('not found', { status: 404 });
    return new Response(r.body, { status: r.status ?? 200, headers: { 'content-type': r.type ?? 'text/plain' } });
  };
  return { fetcher, seen };
}

const json = (v: unknown): Body => ({ body: JSON.stringify(v), type: 'application/ld+json' });

describe('entryCandidates', () => {
  it('drops the query first, then walks up the path', () => {
    expect(entryCandidates('https://x.org/api/v2/dts/collection?id=a')).toEqual([
      'https://x.org/api/v2/dts/collection',
      'https://x.org/api/v2/dts',
      'https://x.org/api/v2',
      'https://x.org/api',
      'https://x.org/',
    ]);
  });
  it('starts from the parent when there is no query', () => {
    expect(entryCandidates('https://x.org/a/b/c.json')).toEqual(['https://x.org/a/b', 'https://x.org/a', 'https://x.org/']);
  });
});

describe('classifyUrl', () => {
  it('opens TEI in the viewer', async () => {
    const { fetcher } = fakeFetch({ 'https://x.org/t.xml': { body: '<?xml version="1.0"?><TEI xmlns="http://www.tei-c.org/ns/1.0"/>', type: 'application/xml' } });
    expect(await classifyUrl('https://x.org/t.xml', fetcher)).toEqual({ kind: 'viewer', u: 'https://x.org/t.xml' });
  });

  it('opens XML served as text/plain in the viewer', async () => {
    const { fetcher } = fakeFetch({ 'https://x.org/t': { body: '\n<TEI/>' } });
    expect(await classifyUrl(' https://x.org/t ', fetcher)).toEqual({ kind: 'viewer', u: 'https://x.org/t' });
  });

  it('opens a DTS entry point in the DTS browser', async () => {
    const { fetcher } = fakeFetch({ 'https://x.org/api/dts': json(entry) });
    expect(await classifyUrl('https://x.org/api/dts', fetcher)).toEqual({ kind: 'dts', base: 'https://x.org/api/dts' });
  });

  it('finds the entry point of a collection URL and opens that collection', async () => {
    // The root collection also has a `collection` template; it must not be taken for the entry point
    const { fetcher, seen } = fakeFetch({
      'https://x.org/api/dts/collection?id=a': json(collection),
      'https://x.org/api/dts/collection': json(collection),
      'https://x.org/api/dts': json(entry),
    });
    expect(await classifyUrl('https://x.org/api/dts/collection?id=a', fetcher)).toEqual({
      kind: 'dts',
      base: 'https://x.org/api/dts',
      url: 'https://x.org/api/dts/collection?id=a',
    });
    expect(seen).toHaveLength(3);
  });

  it('says so when a collection has no entry point above it', async () => {
    const { fetcher } = fakeFetch({ 'https://x.org/c?id=a': json(collection) });
    expect(await classifyUrl('https://x.org/c?id=a', fetcher)).toEqual({ kind: 'error', reason: 'dtsNoEntry' });
  });

  it('rejects other JSON (an IIIF manifest, for example)', async () => {
    const { fetcher } = fakeFetch({ 'https://x.org/m.json': json({ '@type': 'Manifest', id: 'm' }) });
    expect(await classifyUrl('https://x.org/m.json', fetcher)).toEqual({ kind: 'error', reason: 'unknown' });
  });

  it('reports the HTTP status', async () => {
    const { fetcher } = fakeFetch({});
    expect(await classifyUrl('https://x.org/none', fetcher)).toEqual({ kind: 'error', reason: 'status', status: 404 });
  });

  it('reports a network or CORS failure', async () => {
    const fetcher = async () => {
      throw new TypeError('Failed to fetch');
    };
    expect(await classifyUrl('https://x.org/t.xml', fetcher)).toEqual({ kind: 'error', reason: 'fetch' });
  });
});
