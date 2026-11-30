'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import PaneCard from './PaneCard';
import { highlightXml, splitXml, type XmlChunk } from '@/lib/xml/highlight';

// 表示の見た目（色）は tei.css の .awase-xml-*。
// 大きな TEI でも速いよう、原文を塊（chunk）に分け、どの塊もまず素の文字列として出す（高さは色付けしても変わらない）。
// 画面に近づいた塊だけを色付きの span に差し替え、いったん色付けしたものはそのままにする。
// 塊の先頭の行は data-start-line に持つ。本文の要素から該当の行へ動かすときの足場になる

function Chunk({ chunk, root }: { chunk: XmlChunk; root: HTMLElement | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (lit || !el || !root) return;
    // IntersectionObserver が無い環境では、最初から全部を色付けする
    if (typeof IntersectionObserver === 'undefined') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLit(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLit(true);
          io.disconnect();
        }
      },
      { root, rootMargin: '800px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [lit, root]);

  const tokens = useMemo(() => (lit ? highlightXml(chunk.text) : null), [lit, chunk.text]);
  return (
    <div ref={ref} data-start-line={chunk.startLine} data-start-offset={chunk.startOffset} data-lit={lit ? 'true' : undefined}>
      {tokens
        ? tokens.map((t, i) =>
            t.kind === 'text' ? t.text : (
              <span key={i} className={`awase-xml-${t.kind === 'attrName' ? 'attr-name' : t.kind === 'attrValue' ? 'attr-value' : t.kind}`}>
                {t.text}
              </span>
            ),
          )
        : chunk.text}
    </div>
  );
}

export default function XmlPane({ text }: { text: string }) {
  const t = useTranslations('Viewer');
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const chunks = useMemo(() => splitXml(text), [text]);
  const lines = useMemo(() => text.split('\n').length - (text.endsWith('\n') ? 1 : 0), [text]);
  return (
    <PaneCard
      data-testid="xml-pane"
      bar={
        <>
          <span className="font-bold text-[var(--ds-fg)]">{t('xml')}</span>
          <span className="text-xs text-[var(--ds-fg-muted)]">{t('xmlLines', { count: lines })}</span>
        </>
      }
    >
      <div ref={setRoot} className="h-full overflow-y-auto overflow-x-hidden p-3" tabIndex={0} aria-label={t('xml')}>
        <pre className="awase-xml m-0">
          {chunks.map((c) => (
            <Chunk key={c.startOffset} chunk={c} root={root} />
          ))}
        </pre>
      </div>
    </PaneCard>
  );
}
