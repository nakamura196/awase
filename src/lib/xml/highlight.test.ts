import { describe, expect, it } from 'vitest';
import { highlightXml, splitXml } from './highlight';

const join = (s: string) => highlightXml(s).map((t) => t.text).join('');

describe('splitXml', () => {
  it('塊をつなぐと原文に戻り、startLine・startOffset が合う', () => {
    const text = Array.from({ length: 25 }, (_, i) => `<l n="${i}">行${i}</l>`).join('\n') + '\n';
    const chunks = splitXml(text, 10);
    expect(chunks.map((c) => c.text).join('')).toBe(text);
    expect(chunks.length).toBe(3);
    for (const c of chunks) {
      expect(text.slice(c.startOffset, c.startOffset + c.text.length)).toBe(c.text);
      expect(text.slice(0, c.startOffset).split('\n').length - 1).toBe(c.startLine);
    }
    expect(chunks.map((c) => c.startLine)).toEqual([0, 10, 20]);
  });
  it('複数行のタグ・コメント・CDATA・処理命令の途中では切らない', () => {
    const text = '<a>\n<b\n  x="1"\n  y="2"/>\n<!-- c\nc\nc -->\n<![CDATA[\nx\n]]>\n<?pi\na?>\nend\n';
    const chunks = splitXml(text, 1);
    expect(chunks.map((c) => c.text).join('')).toBe(text);
    for (const c of chunks) {
      const marks = c.text.match(/<!--|-->|<!\[CDATA\[|\]\]>|<\?|\?>/g) ?? [];
      expect(marks.length % 2).toBe(0);
      expect(() => highlightXml(c.text)).not.toThrow();
      // 各塊は、開いたまま閉じない < を持たない
      expect(c.text.replace(/<[^>]*>/g, '')).not.toContain('<');
    }
  });
  it('属性値の中の > でタグが終わったと見なさない', () => {
    const text = '<a title="x > y\nz">t</a>\nnext\n';
    const chunks = splitXml(text, 1);
    expect(chunks.map((c) => c.text).join('')).toBe(text);
    expect(chunks[0].text.startsWith('<a title="x > y\nz">t</a>\n')).toBe(true);
  });
  it('空の入力でも 1 塊返す', () => {
    expect(splitXml('')).toEqual([{ text: '', startLine: 0, startOffset: 0 }]);
  });
});

describe('highlightXml', () => {
  it('断片をつなぐと入力に戻る', () => {
    const s = '<?xml version="1.0"?>\n<TEI xmlns="x" a=\'b\'><!-- c --><p n="1">a &amp; b &#x3042;<![CDATA[<z>]]><lb/></p></TEI>';
    expect(join(s)).toBe(s);
  });
  it('タグ名・属性名・属性値・記号を分ける', () => {
    expect(highlightXml('<p n="1">')).toEqual([
      { kind: 'punct', text: '<' },
      { kind: 'tag', text: 'p' },
      { kind: 'text', text: ' ' },
      { kind: 'attrName', text: 'n' },
      { kind: 'punct', text: '=' },
      { kind: 'attrValue', text: '"1"' },
      { kind: 'punct', text: '>' },
    ]);
  });
  it('属性値の中の > を含めて 1 つのタグとして読む', () => {
    const t = highlightXml('<a t="x > y">z</a>');
    expect(t.find((x) => x.kind === 'attrValue')?.text).toBe('"x > y"');
    expect(t.filter((x) => x.kind === 'text').map((x) => x.text)).toContain('z');
  });
  it('実体参照を分ける', () => {
    expect(highlightXml('a&amp;b&#x3042;')).toEqual([
      { kind: 'text', text: 'a' },
      { kind: 'entity', text: '&amp;' },
      { kind: 'text', text: 'b' },
      { kind: 'entity', text: '&#x3042;' },
    ]);
  });
  it('コメント・CDATA・処理命令', () => {
    expect(highlightXml('<!--c--><![CDATA[x]]><?p?>').map((t) => t.kind)).toEqual(['comment', 'cdata', 'pi']);
  });
});
