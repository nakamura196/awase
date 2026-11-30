import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 旧 XSL 画面（/xsl/）。表示スタイルはビューアの中で選ぶようになったので、/xsl/ は同じクエリのまま /viewer/ に移る。
// 移った先で、旧 XSL 画面でできていたこと（XSLT の変換・OCR 影印ビュー・固有名と地図のペイン・embed）が続けてできるかも見る。
// TEI は外のサイトに取りに行かず、見本（e2e/fixtures/sample.xml）を返す。変換は本物の SaxonJS とコンパイル済み SEF（public/xsl/）で行う
const FIXTURE = readFileSync(path.join(__dirname, 'fixtures/sample.xml'), 'utf-8');
const TEI_URL = 'https://example.org/tei/sample.xml';
const enc = encodeURIComponent(TEI_URL);

test.beforeEach(async ({ page }) => {
  await page.route(TEI_URL, (route) =>
    route.fulfill({ body: FIXTURE, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' } }),
  );
});

test('/ja/xsl/ は同じクエリのまま /ja/viewer/ に移り、変換した本文を出す', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/ja/xsl/?u=${enc}&xsl=reading`);
  await expect(page).toHaveURL(new RegExp(`/ja/viewer/\\?u=${enc.replace(/[.%]/g, '\\$&')}&xsl=reading$`));
  await expect(page.getByTestId('viewer-style-select')).toHaveValue('reading');
  const frame = page.frameLocator('[data-testid="xsl-frame"]');
  await expect(frame.locator('body')).toContainText('一行目の本文。');
  await expect(page.locator('[data-testid="xsl-frame"]')).toHaveAttribute('sandbox', 'allow-scripts allow-popups');
  expect(errors).toEqual([]);
});

test('言語の無い /xsl/ も、どちらかの言語の /viewer/ に移る', async ({ page }) => {
  await page.goto(`/xsl/?u=${enc}&xsl=notes`);
  await expect(page).toHaveURL(/\/(ja|en)\/viewer\/\?u=.+&xsl=notes$/);
  await expect(page.getByTestId('viewer-style-select')).toHaveValue('notes');
});

test('tei-tools 形式のトップの ?url=...&xsl=... は /viewer/ に移る', async ({ page }) => {
  await page.goto(`/?url=${enc}&xsl=reading`);
  await expect(page).toHaveURL(/\/(ja|en)\/viewer\/\?url=.+&xsl=reading$/);
  await expect(page.frameLocator('[data-testid="xsl-frame"]').locator('body')).toContainText('一行目の本文。');
});

test('embed=1 も引き継ぎ、帯を出さない', async ({ page }) => {
  await page.goto(`/ja/xsl/?u=${enc}&xsl=reading&embed=1`);
  await expect(page).toHaveURL(/\/ja\/viewer\/.*embed=1/);
  await expect(page.frameLocator('[data-testid="xsl-frame"]').locator('body')).toContainText('一行目の本文。');
  await expect(page.locator('header')).toHaveCount(0);
});

test('LINE風 対話ビュー（xsl=line）を選べ、東洋文庫固有の XSL（urenja / vellum / manchu）は選択肢に出ない', async ({ page }) => {
  await page.goto(`/ja/xsl/?u=${enc}&xsl=line`);
  const select = page.getByTestId('viewer-style-select');
  await expect(select).toHaveValue('line');
  const optionValues = await select.locator('option').evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
  expect(optionValues).not.toContain('urenja');
  expect(optionValues).not.toContain('vellum');
  expect(optionValues).not.toContain('manchu');
  await expect(page.getByTestId('xsl-line-view')).toContainText('一行目の本文。');
});

// OCR の翻刻ビュー。影印の画像を OpenSeadragon（CDN）で出す。iframe の srcdoc の中で動くかを見る。
// 画像は TEI の置き場所を基準に解決される（images/f1.png → https://example.org/tei/images/f1.png）
const OCR_URL = 'https://example.org/tei/ocr.xml';
async function routeOcr(page: Page, asked: string[]) {
  await page.route(OCR_URL, (route) =>
    route.fulfill({
      body: readFileSync(path.join(__dirname, 'fixtures/ocr.xml'), 'utf-8'),
      contentType: 'application/xml',
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  for (const n of [1, 2]) {
    await page.route(`https://example.org/tei/images/f${n}.png`, (route) => {
      asked.push(`f${n}`);
      return route.fulfill({
        body: readFileSync(path.join(__dirname, `fixtures/ocr-f${n}.png`)),
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
      });
    });
  }
}

test('OCR ビューは影印の画像を出し、頁送りで次の画像に替わる', async ({ page }) => {
  const asked: string[] = [];
  await routeOcr(page, asked);
  await page.goto(`/ja/xsl/?u=${encodeURIComponent(OCR_URL)}&xsl=ocr`);
  const frame = page.frameLocator('[data-testid="xsl-frame"]');
  // 画像が描かれると canvas ができる
  await expect(frame.locator('.facsimile canvas').first()).toBeVisible();
  // 影印は XSL の出力の中に出すので、ビューアの画像ペインは既定で出さない（本文の枠が全幅になる）
  await expect(page.getByRole('button', { name: '画像' })).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => asked).toContain('f1');
  await frame.getByRole('button', { name: /次へ/ }).click();
  await expect(frame.locator('.tei-page-active .facsimile canvas')).toBeVisible();
  await expect.poll(() => asked).toContain('f2');
});

test('XSL の表示でも、固有表現・地図のペインが本文の横に出る', async ({ page }) => {
  const MAP_TEI_URL = 'https://example.org/tei/sample-diplomatic.xml';
  const mapTeiXml = `<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0">
  <teiHeader>
    <fileDesc><titleStmt><title>復安南国書</title></titleStmt><publicationStmt><p>p</p></publicationStmt><sourceDesc><p>s</p></sourceDesc></fileDesc>
    <profileDesc>
      <particDesc>
        <listPerson>
          <person xml:id="徳陽">
            <persName>徳陽</persName>
            <note type="schema:description">日本僧</note>
          </person>
        </listPerson>
      </particDesc>
      <settingDesc>
        <listPlace>
          <place xml:id="五島">
            <placeName>五島</placeName>
            <location><geo>32.695 128.84</geo></location>
            <note type="schema:description">五島列島</note>
          </place>
        </listPlace>
      </settingDesc>
    </profileDesc>
  </teiHeader>
  <text>
    <body>
      <div type="釈文">
        <p><persName corresp="徳陽">徳陽</persName>が<placeName corresp="#五島">五島</placeName>に至る。</p>
      </div>
    </body>
  </text>
</TEI>`;
  await page.route(MAP_TEI_URL, (route) =>
    route.fulfill({ body: mapTeiXml, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto(`/ja/xsl/?u=${encodeURIComponent(MAP_TEI_URL)}&xsl=reading`);
  await expect(page.locator('[data-testid="map-pane"]')).toBeVisible();
  await expect(page.locator('[data-testid="entities-pane"]')).toBeVisible();
  await expect(page.locator('[data-testid="entities-pane"]')).toContainText('日本僧');
  // 縦書き切り替えボタンがあり、初期状態で有効（日本語テキスト）になっている
  const vBtn = page.getByRole('button', { name: '縦書き' });
  await expect(vBtn).toHaveAttribute('aria-pressed', 'true');
  const frame = page.frameLocator('[data-testid="xsl-frame"]');
  await expect(frame.locator('html')).toHaveClass(/is-vertical/);
  await vBtn.click();
  await expect(vBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(frame.locator('html')).not.toHaveClass(/is-vertical/);
});

// 幅 720px 以下では頁を縦に積む。影印の列が高さ 0 に潰れず、画像が見えること
test.describe('狭い画面', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('OCR ビューの影印が潰れない', async ({ page }) => {
    await routeOcr(page, []);
    await page.goto(`/ja/viewer/?u=${encodeURIComponent(OCR_URL)}&xsl=ocr`);
    const col = page.frameLocator('[data-testid="xsl-frame"]').locator('.tei-page-active .facsimile-col');
    await expect(col).toBeVisible();
    await expect.poll(async () => (await col.boundingBox())?.height ?? 0).toBeGreaterThan(200);
  });
});
