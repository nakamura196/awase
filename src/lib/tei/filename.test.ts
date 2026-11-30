import { describe, it, expect } from 'vitest';
import { sourceFileName } from './filename';

describe('sourceFileName', () => {
  it('uses the last path segment', () => {
    expect(sourceFileName('https://www.hi.u-tokyo.ac.jp/collection/digitalgallery/dc/api/tei/shoen/ho_172.xml')).toBe('ho_172.xml');
    expect(sourceFileName('http://localhost:3839/cookbook/div-head-p.xml')).toBe('div-head-p.xml');
  });
  it('decodes and keeps non-ASCII names', () => {
    expect(sourceFileName('https://example.org/tei/%E6%A1%90%E5%A3%BA.xml')).toBe('桐壺.xml');
  });
  it('adds .xml when the segment has no extension', () => {
    expect(sourceFileName('https://example.org/tei/01')).toBe('01.xml');
  });
  it('names a DTS document after resource and ref', () => {
    expect(sourceFileName('https://example.org/api/dts/document?resource=urn:x:ho_172&ref=a1')).toBe('ho_172_a1.xml');
    expect(sourceFileName('https://example.org/api/dts/document?resource=https%3A%2F%2Fex.org%2Ftext%2Fgenji01')).toBe('genji01.xml');
  });
  it('falls back to tei.xml', () => {
    expect(sourceFileName('https://example.org/')).toBe('tei.xml');
    expect(sourceFileName('::not a url')).not.toBe('');
  });
});
