// XML の原文を、色分けできる形に切る（XmlPane 用）。依存を足さず、正規表現だけで読む。
// 大きな TEI でも速いように、原文を行数ごとの塊（chunk）に分け、塊ごとに独立して色付けできるようにする。

// コメント・CDATA・処理命令・タグ。属性値の中の > でタグが終わらないよう、引用符の中は別に読む
const MARKUP = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:[^>"']|"[^"]*"|'[^']*')*>/g;

export interface XmlChunk {
  text: string;
  /** この塊の先頭の行番号（0 始まり） */
  startLine: number;
  /** この塊の先頭の、原文の中での文字位置 */
  startOffset: number;
}

/**
 * 原文を linesPerChunk 行ごとの塊に分ける。切るのは文字データの中の改行の直後だけで、
 * タグ・コメント・CDATA・処理命令の途中では切らない（塊ごとに色付けしても崩れない）。
 * 塊をつなぐと原文に戻る
 */
export function splitXml(text: string, linesPerChunk = 200): XmlChunk[] {
  const chunks: XmlChunk[] = [];
  let chunkStart = 0;
  let chunkStartLine = 0;
  let line = 0; // いまの位置の行番号
  let sinceCut = 0; // 現在の塊に入った改行の数

  const cut = (at: number) => {
    chunks.push({ text: text.slice(chunkStart, at), startLine: chunkStartLine, startOffset: chunkStart });
    chunkStart = at;
    chunkStartLine = line;
    sinceCut = 0;
  };

  // 文字データ [from, to) を走り、改行の直後で切れるなら切る
  const scanText = (from: number, to: number) => {
    let i = text.indexOf('\n', from);
    while (i !== -1 && i < to) {
      line++;
      sinceCut++;
      if (sinceCut >= linesPerChunk) cut(i + 1);
      i = text.indexOf('\n', i + 1);
    }
  };
  // 切れない区間（マークアップ）の改行は数えるだけ
  const scanMarkup = (from: number, to: number) => {
    let i = text.indexOf('\n', from);
    while (i !== -1 && i < to) {
      line++;
      sinceCut++;
      i = text.indexOf('\n', i + 1);
    }
  };

  const re = new RegExp(MARKUP.source, 'g');
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    scanText(last, m.index);
    scanMarkup(m.index, m.index + m[0].length);
    last = m.index + m[0].length;
  }
  scanText(last, text.length);
  if (chunkStart < text.length || chunks.length === 0) cut(text.length);
  return chunks;
}

export type XmlTokenKind = 'tag' | 'attrName' | 'attrValue' | 'punct' | 'comment' | 'pi' | 'cdata' | 'entity' | 'text';
export interface XmlToken {
  kind: XmlTokenKind;
  text: string;
}

const ENTITY = /&(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z_][\w.-]*);/g;
const ATTRS = /(\s+)|("[^"]*"|'[^']*')|(=)|([^\s="'=]+)|(["'])/g;
const TAG = /^(<\/?)([^\s/>]*)([\s\S]*?)(\/?>)$/;

function pushText(out: XmlToken[], s: string) {
  let last = 0;
  ENTITY.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ENTITY.exec(s))) {
    if (m.index > last) out.push({ kind: 'text', text: s.slice(last, m.index) });
    out.push({ kind: 'entity', text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ kind: 'text', text: s.slice(last) });
}

function pushTag(out: XmlToken[], tag: string) {
  const m = TAG.exec(tag);
  if (!m) {
    out.push({ kind: 'text', text: tag });
    return;
  }
  out.push({ kind: 'punct', text: m[1] });
  if (m[2]) out.push({ kind: 'tag', text: m[2] });
  const attrs = m[3];
  ATTRS.lastIndex = 0;
  let a: RegExpExecArray | null;
  let last = 0;
  while ((a = ATTRS.exec(attrs))) {
    if (a.index > last) out.push({ kind: 'text', text: attrs.slice(last, a.index) });
    last = a.index + a[0].length;
    if (a[1]) out.push({ kind: 'text', text: a[1] });
    else if (a[2]) out.push({ kind: 'attrValue', text: a[2] });
    else if (a[3] || a[5]) out.push({ kind: 'punct', text: a[0] });
    else out.push({ kind: 'attrName', text: a[0] });
  }
  if (last < attrs.length) out.push({ kind: 'text', text: attrs.slice(last) });
  out.push({ kind: 'punct', text: m[4] });
}

/** 1 つの塊（または原文全体）を色付けの断片にする。断片をつなぐと入力に戻る */
export function highlightXml(chunk: string): XmlToken[] {
  const out: XmlToken[] = [];
  const re = new RegExp(MARKUP.source, 'g');
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(chunk))) {
    if (m.index > last) pushText(out, chunk.slice(last, m.index));
    const s = m[0];
    if (s.startsWith('<!--')) out.push({ kind: 'comment', text: s });
    else if (s.startsWith('<![CDATA[')) out.push({ kind: 'cdata', text: s });
    else if (s.startsWith('<?')) out.push({ kind: 'pi', text: s });
    else pushTag(out, s);
    last = m.index + s.length;
  }
  if (last < chunk.length) pushText(out, chunk.slice(last));
  return out;
}
