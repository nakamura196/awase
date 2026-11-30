// Writing direction of a TEI when the URL does not say (no dir= / textDirection=).
// Agreed order (TODO 2026-11-30):
//   1. the URL (handled in viewerParams.explicitVertical)
//   2. the TEI's own CSS on <text>/<body>: @style, or a <rendition> it points to (or one with @selector text/body)
//   3. the language: Japanese -> vertical, anything else -> horizontal.
//      Japanese = xml:lang on <text>/<body>/<TEI>, or the main language in <langUsage>;
//      with no declaration at all, the body is mostly kana/kanji (the Koui Genji TEI declares none).
// The decision itself (decideVertical) is a pure function so it can be tested without a DOM.

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/** What the TEI says about its direction, read from the document */
export interface DirectionFacts {
  /** Raw CSS that applies to <text>/<body> (their @style and the <rendition>s they use), outer first */
  css: string[];
  /** Declared language: xml:lang on <body>, <text>, then <TEI>, then the main language of <langUsage> */
  lang: string | null;
  /** The start of the body text, for counting scripts when no language is declared */
  sample: string;
}

/**
 * writing-mode in a CSS declaration list. vertical-* / sideways-* -> true, horizontal-tb -> false, none -> null.
 * The last declaration wins, as in CSS
 */
export function writingModeVertical(css: string): boolean | null {
  let result: boolean | null = null;
  for (const decl of css.split(';')) {
    const idx = decl.indexOf(':');
    if (idx < 0) continue;
    if (decl.slice(0, idx).trim().toLowerCase() !== 'writing-mode') continue;
    const v = decl
      .slice(idx + 1)
      .replace(/!\s*important\s*$/i, '')
      .trim()
      .toLowerCase();
    if (v.startsWith('vertical') || v.startsWith('sideways') || v === 'tb-rl' || v === 'tb') result = true;
    else if (v.startsWith('horizontal') || v === 'lr-tb' || v === 'lr' || v === 'rl') result = false;
  }
  return result;
}

const JA_SCRIPT = /[぀-ヿㇰ-ㇿ㐀-䶿一-鿿豈-﫿ｦ-ﾟ]/gu;
const LATIN = /[A-Za-zÀ-ɏ]/g;

/** Is the text mostly kana/kanji? (more than half of the letters, ignoring punctuation and digits) */
export function mostlyJapaneseScript(sample: string): boolean {
  const ja = sample.match(JA_SCRIPT)?.length ?? 0;
  const latin = sample.match(LATIN)?.length ?? 0;
  return ja > 0 && ja > latin;
}

/** Decide the direction from the facts (steps 2 and 3) */
export function decideVertical(facts: DirectionFacts): boolean {
  // Inner CSS (body) overrides outer (text)
  let fromCss: boolean | null = null;
  for (const css of facts.css) {
    const v = writingModeVertical(css);
    if (v !== null) fromCss = v;
  }
  if (fromCss !== null) return fromCss;
  if (facts.lang) return /^ja(-|$)/i.test(facts.lang.trim());
  return mostlyJapaneseScript(facts.sample);
}

function xmlLang(el: Element | null | undefined): string | null {
  if (!el) return null;
  const v = el.getAttributeNS(XML_NS, 'lang') ?? el.getAttribute('xml:lang');
  return v?.trim() || null;
}

function first(root: Document | Element, name: string): Element | null {
  return root.getElementsByTagNameNS('*', name)[0] ?? null;
}

/** The main language of <langUsage>: the one with the highest @usage, else the first */
function langUsageMain(tei: Document): string | null {
  const usage = first(tei, 'langUsage');
  if (!usage) return null;
  let best: { ident: string; usage: number } | null = null;
  for (const l of Array.from(usage.getElementsByTagNameNS('*', 'language'))) {
    const ident = l.getAttribute('ident')?.trim();
    if (!ident) continue;
    const u = Number(l.getAttribute('usage') ?? '');
    const score = Number.isFinite(u) && l.hasAttribute('usage') ? u : -1;
    if (!best || score > best.usage) best = { ident, usage: score };
  }
  return best?.ident ?? null;
}

/** Raw CSS of the tagsDecl <rendition>s, by xml:id and by @selector */
function renditions(tei: Document): { byId: Map<string, string>; bySelector: Map<string, string> } {
  const byId = new Map<string, string>();
  const bySelector = new Map<string, string>();
  for (const r of Array.from(tei.getElementsByTagNameNS('*', 'rendition'))) {
    if (r.parentElement?.localName !== 'tagsDecl') continue;
    if ((r.getAttribute('scheme') ?? 'css').toLowerCase() !== 'css') continue;
    if (r.getAttribute('scope')) continue;
    const css = r.textContent ?? '';
    const id = r.getAttributeNS(XML_NS, 'id') ?? r.getAttribute('xml:id');
    if (id) byId.set(id, css);
    const sel = r.getAttribute('selector');
    if (sel) for (const s of sel.split(',')) bySelector.set(s.trim().replace(/^tei\|/, ''), css);
  }
  return { byId, bySelector };
}

/** Read the facts from a parsed TEI */
export function readDirectionFacts(tei: Document): DirectionFacts {
  const text = first(tei, 'text');
  const body = text ? first(text, 'body') : null;
  const { byId, bySelector } = renditions(tei);
  const css: string[] = [];
  for (const [el, name] of [
    [text, 'text'],
    [body, 'body'],
  ] as const) {
    if (!el) continue;
    const sel = bySelector.get(name);
    if (sel) css.push(sel);
    for (const token of (el.getAttribute('rendition') ?? '').trim().split(/\s+/)) {
      if (token.startsWith('#') && byId.has(token.slice(1))) css.push(byId.get(token.slice(1))!);
    }
    const style = el.getAttribute('style');
    if (style) css.push(style);
  }
  const lang = xmlLang(body) ?? xmlLang(text) ?? xmlLang(tei.documentElement) ?? langUsageMain(tei);
  // No <text>: a sourceDoc-only TEI. Count what is in the sourceDoc
  const content = body ?? text ?? first(tei, 'sourceDoc');
  const sample = (content?.textContent ?? '').slice(0, 5000);
  return { css, lang, sample };
}

/** Vertical by default? (used only when the URL has no dir= / textDirection=) */
export function detectVertical(tei: Document): boolean {
  return decideVertical(readDirectionFacts(tei));
}
