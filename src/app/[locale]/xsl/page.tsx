import PathRedirect from '@/components/PathRedirect';
import { setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';

// 旧 XSL 画面。表示スタイル (xsl=reading / line / ocr ...) はビューアの中で選ぶようになったので、
// /<言語>/xsl/?u=...&xsl=... を、同じクエリのまま /<言語>/viewer/ に移す。
// ビューアは u・url・tei、xsl、dir、panes、id、embed を同じ意味で受ける。
export const metadata: Metadata = {
  title: 'Awase',
  robots: { index: false },
};

export default async function XslPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PathRedirect locale={locale === 'ja' ? 'ja' : 'en'} path="/viewer/" />;
}

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'ja' }];
}
