'use client';

import { useEffect } from 'react';
import { localizedUrl, type Locale } from '@/lib/locale';

// 静的書き出しなのでサーバ側で転送できない。言語の決まったページを、同じ言語の別のパスへ移す。
// クエリ (?u=...) と # は引き継ぐ。replace にするのは、戻るボタンで再び飛ばされないようにするため。
export default function PathRedirect({ locale, path }: { locale: Locale; path: string }) {
  useEffect(() => {
    const { search, hash } = window.location;
    window.location.replace(localizedUrl(locale, path, search, hash));
  }, [locale, path]);

  // JavaScript が動かない環境向けに、行き先へのリンクを出しておく。
  return (
    <noscript>
      <p>
        <a href={localizedUrl(locale, path)}>{localizedUrl(locale, path)}</a>
      </p>
    </noscript>
  );
}
