import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// DTS の画面。DTS の応答は外に取りに行かず、実際の応答を短くした見本（e2e/fixtures/dts-*.json）を返す
const fx = (name: string) => readFileSync(path.join(__dirname, 'fixtures', name), 'utf-8');
const SAMPLE_TEI = fx('sample.xml');
const BASE = 'https://dts.example.org/api/v2/dts';
const RES = 'urn:kouigenjimonogatari.1';
const RES_URL = `${BASE}/collection?id=${RES}`;
const CORS = { 'access-control-allow-origin': '*' };

const open = (q = '') => `/ja/dts/?base=${encodeURIComponent(BASE)}${q}`;

test.beforeEach(async ({ page }) => {
  await page.route('https://dts.example.org/**', (route) => {
    const u = new URL(route.request().url());
    const json = (name: string) =>
      route.fulfill({ body: fx(name), contentType: 'application/json', headers: CORS });
    switch (u.pathname) {
      case '/api/v2/dts':
        return json('dts-entry.json');
      case '/api/v2/dts/collection':
        return json(u.searchParams.get('id') === RES ? 'dts-resource.json' : 'dts-collection-root.json');
      case '/api/v2/dts/navigation':
        return json(u.searchParams.get('ref') === '5' ? 'dts-navigation-ref.json' : 'dts-navigation-top.json');
      case '/api/v2/dts/document':
        return route.fulfill({ body: SAMPLE_TEI, contentType: 'application/tei+xml', headers: CORS });
      default:
        return route.fulfill({ status: 404, body: '{}', headers: CORS });
    }
  });
});

const esc = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('和歌の引用構造に切り替えると、tree=waka を付けて単位と本文を取る', async ({ page }) => {
  const navRequests: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/v2/dts/navigation')) navRequests.push(r.url());
  });
  await page.goto(open(`&url=${encodeURIComponent(RES_URL)}`));
  const chooser = page.getByRole('navigation', { name: '引用の構造' });
  await expect(chooser.getByRole('link', { name: /ページ・行による引用構造/ })).toHaveAttribute('aria-current', 'true');
  await chooser.getByRole('link', { name: /和歌（短歌）による引用構造/ }).click();
  await expect(page).toHaveURL(/tree=waka/);
  await expect(chooser.getByRole('link', { name: /和歌（短歌）による引用構造/ })).toHaveAttribute('aria-current', 'true');
  await expect(page.getByText('page 5').first()).toBeVisible();
  expect(navRequests.some((u) => new URL(u).searchParams.get('tree') === 'waka')).toBe(true);
  const unit5 = page.locator('li', { hasText: 'page 5' }).first().getByRole('link', { name: 'viewer で開く' }).first();
  await expect(unit5).toHaveAttribute('href', new RegExp(esc(encodeURIComponent('&ref=5&tree=waka'))));
});

test('資料と単位に XML・JSON・ダウンロードのリンクがある', async ({ page }) => {
  await page.goto(open(`&url=${encodeURIComponent(RES_URL)}`));
  await expect(page.getByRole('heading', { level: 2, name: /桐壺/ })).toBeVisible();
  const whole = `${BASE}/document?resource=${RES}`;
  await expect(page.getByRole('link', { name: 'XML' }).first()).toHaveAttribute('href', `${whole}&mediaType=application%2Fxml`);
  await expect(page.getByRole('link', { name: 'ダウンロード' }).first()).toHaveAttribute('href', whole);
  await expect(page.getByRole('link', { name: 'JSON' }).first()).toHaveAttribute('href', RES_URL);
  await expect(page.getByRole('link', { name: 'JSON' }).nth(1)).toHaveAttribute('href', /\/navigation\?resource=.*down=1/);
});

test('サーバが application/xml を返せない資料では、XML のリンクに mediaType を付けず、download を使う', async ({ page }) => {
  // 史料編纂所の DTS の形: mediaTypes は application/tei+xml だけ、資料全体のファイルは download に書く
  const DOWNLOAD = 'https://dts.example.org/tei/kiritsubo.xml';
  await page.route(`${BASE}/collection?id=${RES}`, async (route) => {
    const json = JSON.parse(fx('dts-resource.json'));
    json.mediaTypes = ['application/tei+xml'];
    json.download = DOWNLOAD;
    await route.fulfill({ body: JSON.stringify(json), contentType: 'application/json', headers: CORS });
  });
  await page.goto(open(`&url=${encodeURIComponent(RES_URL)}`));
  await expect(page.getByRole('heading', { level: 2, name: /桐壺/ })).toBeVisible();
  const whole = `${BASE}/document?resource=${RES}`;
  await expect(page.getByRole('link', { name: 'XML' }).first()).toHaveAttribute('href', whole);
  await expect(page.getByRole('link', { name: 'ダウンロード' }).first()).toHaveAttribute('href', DOWNLOAD);
  // 単位の XML のリンクにも mediaType を付けない
  await expect(page.getByRole('link', { name: 'XML' }).nth(1)).not.toHaveAttribute('href', /mediaType=/);
});

test('以前の DTS Viewer の、url に Navigation を書いたリンクも資料を開く', async ({ page }) => {
  const nav = `${BASE}/navigation?resource=${RES}&down=1&tree=waka`;
  await page.goto(open(`&url=${encodeURIComponent(nav)}`));
  await expect(page.getByRole('heading', { level: 2, name: /桐壺/ })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`url=${esc(encodeURIComponent(RES_URL))}`));
  await expect(page).toHaveURL(/tree=waka/);
});

test('入口を指定せずに開くと、見本エンドポイントと DTS の説明が並ぶ', async ({ page }) => {
  // 既定の入口（genji.ldas.jp）には取りに行かせない。見本と説明は読み込みの成否によらず出る
  await page.route('https://genji.ldas.jp/**', (route) => route.abort());
  await page.goto('/ja/dts/');
  // 移行元（dts-viewer）と同様に見本エンドポイント（Examples）が並ぶ
  const examples = page.getByTestId('dts-examples');
  await expect(examples).toBeVisible();
  await expect(examples.getByRole('link', { name: /校異源氏物語テキストDB/ })).toBeVisible();
  await expect(examples.getByRole('link', { name: /DraCor/ })).toBeVisible();
  await expect(examples.getByRole('link', { name: /Alpheios/ })).toBeVisible();
  await expect(examples.getByRole('link', { name: /Perseids/ })).toBeVisible();
  await expect(examples.getByRole('link', { name: /Epigraphische Datenbank Heidelberg/ })).toBeVisible();
  await expect(page.getByTestId('dts-about')).toBeVisible();
  // 入口を指定していないときは、入口の欄を出す
  await expect(page.getByRole('textbox', { name: 'DTS の入口の URL' })).toBeVisible();
});

test('入口の「変更」を押すと、入口の欄が出る', async ({ page }) => {
  await page.goto(open());
  await page.getByTestId('dts-base-summary').getByRole('button', { name: '変更' }).click();
  await expect(page.getByRole('textbox', { name: 'DTS の入口の URL' })).toHaveValue(BASE);
});

test('根のコレクションが子を並べ、たどると url= が変わる', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(open());
  await expect(page.getByRole('heading', { level: 2, name: '校異源氏物語テキストDB' })).toBeVisible();
  // 入口を指定して開いたときは、見本と DTS の説明を出さない
  await expect(page.getByTestId('dts-examples')).toHaveCount(0);
  await expect(page.getByTestId('dts-about')).toHaveCount(0);
  // 入口の欄は 1 行の表示にたたみ、「変更」で欄に戻す
  await expect(page.getByRole('textbox', { name: 'DTS の入口の URL' })).toHaveCount(0);
  await expect(page.getByTestId('dts-base-summary')).toContainText(BASE);
  await expect(page.getByRole('link', { name: /桐壺/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /帚木/ })).toBeVisible();
  // 書誌情報（作成者）
  await expect(page.getByText('裏源氏勉強会')).toBeVisible();

  await page.getByRole('link', { name: /桐壺/ }).click();
  await expect(page).toHaveURL(new RegExp(`url=${encodeURIComponent(RES_URL).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  await expect(page.getByRole('heading', { level: 2, name: /桐壺/ })).toBeVisible();

  // たどった先でも、入口の欄は出さない
  await expect(page.getByRole('textbox', { name: 'DTS の入口の URL' })).toHaveCount(0);

  // 戻るで根に帰る
  await page.goBack();
  await expect(page.getByRole('link', { name: /帚木/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('資料は引用できる単位と viewer への入口を出す（XSL の入口は出さない）', async ({ page }) => {
  await page.goto(open(`&url=${encodeURIComponent(RES_URL)}`));
  await expect(page.getByRole('heading', { level: 2, name: /桐壺/ })).toBeVisible();
  await expect(page.getByText('page > line')).toBeVisible();
  const items = page.locator('li', { hasText: 'page 5' }).first();
  await expect(items).toBeVisible();
  await expect(page.getByText('page 6').first()).toBeVisible();

  // 全体を viewer で開く
  const whole = `${BASE}/document?resource=${RES}`;
  const viewerLink = page.getByRole('link', { name: 'viewer で開く' }).first();
  await expect(viewerLink).toHaveAttribute('href', new RegExp(`/viewer/\\?u=${encodeURIComponent(whole).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
  // Display styles (XSL included) are chosen inside the viewer
  await expect(page.getByRole('link', { name: 'XSL で開く' })).toHaveCount(0);

  // 単位 5 の viewer リンクは ref=5 付き
  const unit5 = items.getByRole('link', { name: 'viewer で開く' }).first();
  await expect(unit5).toHaveAttribute('href', new RegExp(encodeURIComponent(`${whole}&ref=5`).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  // 下の単位を開く
  await items.getByRole('button').click();
  await expect(items.getByText('line 0005-01.json')).toBeVisible();

  // viewer のリンクをたどると本文が出る
  await unit5.click();
  await expect(page).toHaveURL(/\/viewer\/\?u=/);
  await expect(page.getByTestId('text-pane')).toBeVisible();
  await expect(page.getByTestId('text-pane').locator('tei-seg#s1')).toHaveText('一行目の本文。');
});

test('入口が壊れているときはメッセージを出す', async ({ page }) => {
  await page.route('https://broken.example.org/**', (route) =>
    route.fulfill({ status: 500, body: 'x', headers: CORS }),
  );
  await page.goto('/ja/dts/?base=https%3A%2F%2Fbroken.example.org%2Fdts');
  await expect(page.getByText('サーバが 500 を返しました')).toBeVisible();
  // 別の入口を入れ直せるよう、欄を出しておく
  await expect(page.getByRole('textbox', { name: 'DTS の入口の URL' })).toBeVisible();
});
