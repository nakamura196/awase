'use client';

import CommonLayout from '@/components/layout/Common';
import PageContainer from '@/components/layout/PageContainer';
import PageHero from '@/components/layout/PageHero';
import { MarkdownContent } from '@nakamura196/react-ui';

// ヘルプ・プライバシーポリシー・利用規約のような、文章を読ませるページ。
// The first `# ` heading becomes the title band (PageHero); the rest sits in one white panel (PageContainer text).
// MarkdownContent（prose-lg）の既定に、次を足している。
// - スマホでは文字を一段小さくする（prose-lg の h1 は 390px 幅では大きすぎる）
// - 長い URL を折り返す（そのままだと画面の外にはみ出す）
// - 見出し 2 の下に線を引き、節の区切りを見えるようにする
// - Section headings stay smaller than the page title in the band (prose-lg's h2 is 30px, the band title 26px)
// - 線・箇条書きの印・区切り線の色をテーマの色にそろえる（ダークモードで浮かないように）
const docClass = [
  'max-sm:prose-base',
  'prose-h2:text-xl sm:prose-h2:text-[1.375rem] prose-h3:text-lg',
  'prose-h2:mt-12 prose-h2:pb-2 prose-h2:border-b prose-h2:border-[var(--ds-border)]',
  'prose-h3:mt-8',
  'prose-a:[overflow-wrap:anywhere]',
  'prose-li:marker:text-[var(--ds-fg-muted)]',
  'prose-hr:border-[var(--ds-border)]',
  'prose-code:text-[var(--ds-fg)] prose-code:before:content-none prose-code:after:content-none',
  'prose-code:bg-[var(--ds-surface-2)] prose-code:px-1 prose-code:rounded prose-code:font-normal prose-code:[overflow-wrap:anywhere]',
].join(' ');

// Split off the first level-1 heading so it can go in the title band
export function splitTitle(content: string): { title: string | null; body: string } {
  const m = content.match(/^\s*#\s+(.+?)\s*$/m);
  if (!m || m.index === undefined) return { title: null, body: content };
  // only when nothing but blank lines comes before it
  if (content.slice(0, m.index).trim()) return { title: null, body: content };
  return { title: m[1], body: content.slice(m.index + m[0].length) };
}

export default function MarkdownPage({ content }: { content: string }) {
  const { title, body } = splitTitle(content);
  return (
    <CommonLayout>
      {title && <PageHero title={title} />}
      <PageContainer width="text">
        <MarkdownContent content={body} className={docClass} />
      </PageContainer>
    </CommonLayout>
  );
}
