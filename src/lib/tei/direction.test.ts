import { describe, expect, it } from 'vitest';
import { decideVertical, mostlyJapaneseScript, readDirectionFacts, writingModeVertical } from './direction';

describe('writingModeVertical', () => {
  it('reads writing-mode from a declaration list', () => {
    expect(writingModeVertical('writing-mode: vertical-rl')).toBe(true);
    expect(writingModeVertical('font-size: 1em; writing-mode: vertical-lr;')).toBe(true);
    expect(writingModeVertical('writing-mode: sideways-rl')).toBe(true);
    expect(writingModeVertical('writing-mode: horizontal-tb')).toBe(false);
    expect(writingModeVertical('writing-mode: tb-rl')).toBe(true);
  });

  it('is null when there is no writing-mode, and the last one wins', () => {
    expect(writingModeVertical('color: red')).toBeNull();
    expect(writingModeVertical('')).toBeNull();
    expect(writingModeVertical('writing-mode: vertical-rl; writing-mode: horizontal-tb')).toBe(false);
  });
});

describe('mostlyJapaneseScript', () => {
  it('counts kana and kanji against Latin letters', () => {
    expect(mostlyJapaneseScript('いづれの御時にか、女御、更衣あまたさぶらひたまひける中に')).toBe(true);
    expect(mostlyJapaneseScript('In the reign of a certain emperor, 帝, many ladies served.')).toBe(false);
    expect(mostlyJapaneseScript('123 , . ')).toBe(false);
    expect(mostlyJapaneseScript('')).toBe(false);
  });
});

describe('decideVertical', () => {
  const ja = 'いづれの御時にか';
  it('the TEI CSS comes before the language', () => {
    expect(decideVertical({ css: ['writing-mode: horizontal-tb'], lang: 'ja', sample: ja })).toBe(false);
    expect(decideVertical({ css: ['writing-mode: vertical-rl'], lang: 'en', sample: 'text' })).toBe(true);
  });

  it('the inner CSS (body) overrides the outer (text)', () => {
    expect(decideVertical({ css: ['writing-mode: vertical-rl', 'writing-mode: horizontal-tb'], lang: null, sample: ja })).toBe(false);
    expect(decideVertical({ css: ['writing-mode: vertical-rl', 'color: red'], lang: null, sample: 'abc' })).toBe(true);
  });

  it('a declared language decides: Japanese is vertical, others horizontal', () => {
    expect(decideVertical({ css: [], lang: 'ja', sample: 'abc' })).toBe(true);
    expect(decideVertical({ css: [], lang: 'ja-Latn', sample: 'abc' })).toBe(true);
    expect(decideVertical({ css: [], lang: 'en', sample: ja })).toBe(false);
    expect(decideVertical({ css: [], lang: 'zh', sample: '天地玄黃' })).toBe(false);
    expect(decideVertical({ css: [], lang: 'jav', sample: ja })).toBe(false);
  });

  it('with no declaration, the script of the body decides', () => {
    expect(decideVertical({ css: [], lang: null, sample: ja })).toBe(true);
    expect(decideVertical({ css: [], lang: null, sample: 'Sample text' })).toBe(false);
  });
});

// Node has no DOMParser: build only what readDirectionFacts touches
interface Spec {
  tag: string;
  attrs?: Record<string, string>;
  text?: string;
  children?: Spec[];
}
function el(spec: Spec, parent: Element | null = null): Element {
  const attrs = spec.attrs ?? {};
  const node = {
    localName: spec.tag,
    parentElement: parent,
    children: [] as Element[],
    getAttribute: (n: string) => attrs[n] ?? null,
    hasAttribute: (n: string) => n in attrs,
    getAttributeNS: (_ns: string | null, n: string) => attrs[`xml:${n}`] ?? null,
    getElementsByTagNameNS(_ns: string | null, name: string) {
      const out: Element[] = [];
      const walk = (e: Element) => {
        for (const c of e.children as unknown as Element[]) {
          if (c.localName === name) out.push(c);
          walk(c);
        }
      };
      walk(node as unknown as Element);
      return out;
    },
    get textContent(): string {
      return (spec.text ?? '') + (node.children as Element[]).map((c) => c.textContent).join('');
    },
  };
  for (const c of spec.children ?? []) node.children.push(el(c, node as unknown as Element));
  return node as unknown as Element;
}
function doc(root: Spec): Document {
  const r = el(root);
  return {
    documentElement: r,
    getElementsByTagNameNS: (ns: string | null, name: string) =>
      r.localName === name ? [r, ...Array.from(r.getElementsByTagNameNS(ns, name))] : r.getElementsByTagNameNS(ns, name),
  } as unknown as Document;
}

describe('readDirectionFacts', () => {
  it('reads @style and @rendition on text/body, and @selector renditions', () => {
    const tei = doc({
      tag: 'TEI',
      children: [
        {
          tag: 'teiHeader',
          children: [
            {
              tag: 'encodingDesc',
              children: [
                {
                  tag: 'tagsDecl',
                  children: [
                    { tag: 'rendition', attrs: { 'xml:id': 'tate' }, text: 'writing-mode: vertical-rl' },
                    { tag: 'rendition', attrs: { selector: 'text' }, text: 'color: black' },
                  ],
                },
              ],
            },
          ],
        },
        { tag: 'text', children: [{ tag: 'body', attrs: { rendition: '#tate', style: 'font-size: 1em' }, text: 'Hello' }] },
      ],
    });
    const facts = readDirectionFacts(tei);
    expect(facts.css).toEqual(['color: black', 'writing-mode: vertical-rl', 'font-size: 1em']);
    expect(facts.lang).toBeNull();
    expect(facts.sample).toBe('Hello');
  });

  it('takes xml:lang from body, text, TEI, then the main langUsage language', () => {
    const header = (langs: Spec[]): Spec => ({ tag: 'teiHeader', children: [{ tag: 'profileDesc', children: [{ tag: 'langUsage', children: langs }] }] });
    const langUsage = doc({
      tag: 'TEI',
      children: [
        header([
          { tag: 'language', attrs: { ident: 'en', usage: '10' } },
          { tag: 'language', attrs: { ident: 'ja', usage: '90' } },
        ]),
        { tag: 'text', children: [{ tag: 'body', text: 'x' }] },
      ],
    });
    expect(readDirectionFacts(langUsage).lang).toBe('ja');
    const onText = doc({ tag: 'TEI', attrs: { 'xml:lang': 'ja' }, children: [{ tag: 'text', attrs: { 'xml:lang': 'en' }, children: [{ tag: 'body' }] }] });
    expect(readDirectionFacts(onText).lang).toBe('en');
    const onRoot = doc({ tag: 'TEI', attrs: { 'xml:lang': 'ja' }, children: [{ tag: 'text', children: [{ tag: 'body' }] }] });
    expect(readDirectionFacts(onRoot).lang).toBe('ja');
  });

  it('uses the sourceDoc text when there is no <text>', () => {
    const tei = doc({ tag: 'TEI', children: [{ tag: 'teiHeader', text: 'Title' }, { tag: 'sourceDoc', text: '南北弐段' }] });
    expect(readDirectionFacts(tei).sample).toBe('南北弐段');
  });
});
