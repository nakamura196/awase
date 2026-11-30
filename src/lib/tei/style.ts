// TEI の @style と、tagsDecl の <rendition> に書かれた CSS を、本文ペインで使ってよい形に直す。
// 外から読んだ TEI なので、見た目を変えるだけの性質に限り、外の資源を読み込む値・位置を動かす性質は捨てる。
// DOM を使わない純粋な関数だけを置き、単体テストで確かめる（style.test.ts）。

/** 通してよい性質。文字の見た目・字下げと余白・行の揃えだけ */
const SAFE_PROPS = new Set([
  'color',
  'background-color',
  'font-weight',
  'font-style',
  'font-variant',
  'font-variant-caps',
  'font-size',
  'font-family',
  'letter-spacing',
  'line-height',
  'text-align',
  'text-indent',
  'text-decoration',
  'text-decoration-line',
  'text-decoration-style',
  'text-decoration-color',
  'text-transform',
  'text-emphasis',
  'text-emphasis-style',
  'text-emphasis-position',
  'text-combine-upright',
  'vertical-align',
  'white-space',
  'margin',
  'margin-top',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'margin-block',
  'margin-block-start',
  'margin-block-end',
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
  'padding',
  'padding-left',
  'padding-right',
  'padding-top',
  'padding-bottom',
  'border',
  'border-top',
  'border-bottom',
  'border-left',
  'border-right',
  'border-style',
  'border-width',
  'border-color',
  'display',
]);

/** display は、塊・行内・非表示の切り替えだけを許す（ページの組みを壊す値は通さない） */
const SAFE_DISPLAY = new Set(['none', 'block', 'inline', 'inline-block']);

/** 値に使ってよい文字。英数字・空白と、長さ・色・名前の表記に要る記号だけ */
const SAFE_VALUE_CHARS = /^[\w\s#%.,+\-'"()]*$/;
/** 文字としては通っても、外の資源を読んだり計算させたりする書き方 */
const UNSAFE_VALUE = /url\s*\(|expression|image-set|attr\s*\(|var\s*\(|env\s*\(|\\/i;

/** 1 つの宣言（性質と値）を通してよいか */
export function isSafeDeclaration(prop: string, value: string): boolean {
  const p = prop.trim().toLowerCase();
  const v = value.trim();
  if (!SAFE_PROPS.has(p) || !v) return false;
  if (!SAFE_VALUE_CHARS.test(v) || UNSAFE_VALUE.test(v)) return false;
  if (p === 'display') return SAFE_DISPLAY.has(v.toLowerCase());
  return true;
}

/**
 * CSS の宣言の並び（"font-weight: bold; color: red"）から、通してよい宣言だけを残す。
 * 何も残らなければ空文字列。!important は落とす（ペインの見た目の決まりを上書きさせない）
 */
export function sanitizeStyle(raw: string | null | undefined): string {
  if (!raw) return '';
  const kept: string[] = [];
  for (const decl of raw.split(';')) {
    const idx = decl.indexOf(':');
    if (idx < 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const value = decl
      .slice(idx + 1)
      .replace(/!\s*important\s*$/i, '')
      .trim();
    if (isSafeDeclaration(prop, value)) kept.push(`${prop}: ${value}`);
  }
  return kept.join('; ');
}

/** 2 つの宣言の並びをつなぐ。後ろ（要素の @style）が前（@rendition）より優先される */
export function joinStyles(...styles: string[]): string {
  return styles.filter(Boolean).join('; ');
}

/** 見た目の宣言（<rendition>）の一覧。xml:id → 通してよい CSS */
export type RenditionMap = Map<string, string>;

/**
 * teiHeader の tagsDecl にある <rendition> を読む。
 * CSS として読めるもの（@scheme が css か、書かれていないもの）だけを使う。
 * @scope（::before など、要素の前後に付ける指定）のあるものは、今は使わない
 */
export function readRenditions(tei: Document): RenditionMap {
  const map: RenditionMap = new Map();
  for (const r of Array.from(tei.getElementsByTagNameNS('*', 'rendition'))) {
    if (r.parentElement?.localName !== 'tagsDecl') continue;
    const id = r.getAttribute('xml:id') ?? r.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'id');
    if (!id) continue;
    const scheme = (r.getAttribute('scheme') ?? 'css').toLowerCase();
    if (scheme !== 'css') continue;
    if (r.getAttribute('scope')) continue;
    const css = sanitizeStyle(r.textContent);
    if (css) map.set(id, css);
  }
  return map;
}

/**
 * 要素の @rendition（"#b #red" のように空白区切りの参照）を、宣言の CSS につなぐ。
 * 文書の中の宣言（#id）だけを見る。外の文書を指す参照は読まない
 */
export function renditionStyle(value: string | null | undefined, map: RenditionMap): string {
  if (!value || map.size === 0) return '';
  const parts: string[] = [];
  for (const token of value.trim().split(/\s+/)) {
    if (!token.startsWith('#')) continue;
    const css = map.get(token.slice(1));
    if (css) parts.push(css);
  }
  return parts.join('; ');
}
