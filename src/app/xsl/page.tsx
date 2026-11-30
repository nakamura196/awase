import LocaleRedirect from '@/components/LocaleRedirect';
import type { Metadata } from 'next';

// 旧 XSL 画面の言語を含まない入口 (論文やウェブページに貼られたリンク)。
// 表示スタイルはビューアの中で選ぶようになったので、/xsl/?u=...&xsl=... を
// 開いた人の言語の /en/viewer/ か /ja/viewer/ に、クエリをそのまま付けて移す。
export const metadata: Metadata = {
  title: 'Awase',
  robots: { index: false },
};

export default function XslRedirectPage() {
  return <LocaleRedirect path="/viewer/" />;
}
