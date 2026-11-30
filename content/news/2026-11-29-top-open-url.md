---
date: 2026-11-29
title.ja: トップページから TEI でも DTS でも URL を入れて開けるようにしました
title.en: Open any TEI or DTS URL from the top page
---

## ja

トップページに URL を入れる欄を設けました。TEI/XML のファイルの URL ならビューアで、DTS の API（入口やコレクション）の URL なら資料目録で開きます。どちらかは、読み込んだ中身を見て判断します。コレクションの URL を入れたときは、その上の階層から DTS の入口を探して開きます。

## en

The top page now has a single URL field. A TEI/XML file opens in the viewer, and a DTS API URL (an entry point or a collection) opens in the DTS browser; Awase tells which by looking at what it loads. For a collection URL, it looks for the DTS entry point in the paths above it.
