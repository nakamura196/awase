import { describe, expect, it } from 'vitest';
import { isSafeDeclaration, joinStyles, readRenditions, renditionStyle, sanitizeStyle } from './style';

// Node 環境（DOMParser 無し）なので、readRenditions が触る所だけを持つ文書を組み立てる
function teiWithRenditions(defs: { attrs: Record<string, string>; css: string; parent?: string }[]): Document {
  const els = defs.map((d) => ({
    localName: 'rendition',
    parentElement: { localName: d.parent ?? 'tagsDecl' },
    textContent: d.css,
    getAttribute: (name: string) => d.attrs[name] ?? null,
    getAttributeNS: (_ns: string | null, name: string) => (name === 'id' ? (d.attrs['xml:id'] ?? null) : null),
  }));
  return {
    getElementsByTagNameNS: (_ns: string | null, name: string) => (name === 'rendition' ? els : []),
  } as unknown as Document;
}

describe('sanitizeStyle', () => {
  it('keeps the indentation and margins that were already allowed', () => {
    expect(sanitizeStyle('text-indent: 2em; margin-top: 1rem; margin-bottom: 3px')).toBe(
      'text-indent: 2em; margin-top: 1rem; margin-bottom: 3px',
    );
  });

  it('keeps properties that only change how text looks', () => {
    expect(sanitizeStyle('font-weight: bold; font-style: italic; color: #c00; text-decoration: underline')).toBe(
      'font-weight: bold; font-style: italic; color: #c00; text-decoration: underline',
    );
    expect(sanitizeStyle('color: rgb(200, 0, 0)')).toBe('color: rgb(200, 0, 0)');
    expect(sanitizeStyle("font-family: 'Noto Serif JP', serif")).toBe("font-family: 'Noto Serif JP', serif");
  });

  it('drops properties that move or overlay the element', () => {
    expect(sanitizeStyle('position: fixed; top: 0; z-index: 9999; width: 100vw')).toBe('');
    expect(sanitizeStyle('writing-mode: horizontal-tb')).toBe('');
  });

  it('drops values that load or compute something', () => {
    expect(sanitizeStyle('background-color: url(https://example.org/x.png)')).toBe('');
    expect(sanitizeStyle('color: expression(alert(1))')).toBe('');
    expect(sanitizeStyle('color: var(--secret)')).toBe('');
    expect(sanitizeStyle('color: \\72 ed')).toBe('');
    expect(sanitizeStyle('font-family: a; color: red</style><script>')).toBe('font-family: a');
  });

  it('allows only block, inline and none for display', () => {
    expect(sanitizeStyle('display: none')).toBe('display: none');
    expect(sanitizeStyle('display: block')).toBe('display: block');
    expect(sanitizeStyle('display: grid')).toBe('');
    expect(sanitizeStyle('display: contents')).toBe('');
  });

  it('drops !important so the pane keeps its own rules', () => {
    expect(sanitizeStyle('color: red !important')).toBe('color: red');
  });

  it('ignores broken declarations and empty input', () => {
    expect(sanitizeStyle(null)).toBe('');
    expect(sanitizeStyle('')).toBe('');
    expect(sanitizeStyle('bold; color:; : red')).toBe('');
    expect(sanitizeStyle('FONT-WEIGHT: bold')).toBe('font-weight: bold');
  });

  it('judges one declaration at a time', () => {
    expect(isSafeDeclaration('font-weight', 'bold')).toBe(true);
    expect(isSafeDeclaration('behavior', 'url(x.htc)')).toBe(false);
  });
});

describe('readRenditions / renditionStyle', () => {
  const tei = teiWithRenditions([
    { attrs: { 'xml:id': 'b', scheme: 'css' }, css: 'font-weight: bold' },
    { attrs: { 'xml:id': 'red' }, css: 'color: red; position: absolute' },
    { attrs: { 'xml:id': 'before', scheme: 'css', scope: 'before' }, css: 'content: "x"' },
    { attrs: { 'xml:id': 'other', scheme: 'free' }, css: 'bold, please' },
    { attrs: { 'xml:id': 'bad', scheme: 'css' }, css: 'background-color: url(x.png)' },
    { attrs: { 'xml:id': 'elsewhere', scheme: 'css' }, css: 'color: green', parent: 'p' },
  ]);
  const map = readRenditions(tei);

  it('reads CSS declarations by xml:id, keeping only safe properties', () => {
    expect(map.get('b')).toBe('font-weight: bold');
    expect(map.get('red')).toBe('color: red');
  });

  it('skips scoped, non-CSS and fully unsafe declarations', () => {
    expect(map.has('before')).toBe(false);
    expect(map.has('other')).toBe(false);
    expect(map.has('bad')).toBe(false);
    expect(map.has('elsewhere')).toBe(false);
  });

  it('joins several pointers in order and ignores unknown or external ones', () => {
    expect(renditionStyle('#b #red', map)).toBe('font-weight: bold; color: red');
    expect(renditionStyle('#nope other.xml#b', map)).toBe('');
    expect(renditionStyle(null, map)).toBe('');
  });

  it('puts the element’s own @style after the declared one so it wins', () => {
    expect(joinStyles(renditionStyle('#red', map), sanitizeStyle('color: blue'))).toBe('color: red; color: blue');
    expect(joinStyles('', '')).toBe('');
  });
});
