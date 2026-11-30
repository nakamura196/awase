import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// The top page's single URL field. Responses are served locally from the same fixtures as dts.spec.ts
const fx = (name: string) => readFileSync(path.join(__dirname, 'fixtures', name), 'utf-8');
const BASE = 'https://dts.example.org/api/v2/dts';
const CORS = { 'access-control-allow-origin': '*' };

test.beforeEach(async ({ page }) => {
  await page.route('https://dts.example.org/**', (route) => {
    const u = new URL(route.request().url());
    const json = (name: string) => route.fulfill({ body: fx(name), contentType: 'application/json', headers: CORS });
    switch (u.pathname) {
      case '/api/v2/dts':
        return json('dts-entry.json');
      case '/api/v2/dts/collection':
        return json(u.searchParams.get('id') ? 'dts-resource.json' : 'dts-collection-root.json');
      case '/tei/sample.xml':
        return route.fulfill({ body: fx('sample.xml'), contentType: 'application/xml', headers: CORS });
      case '/manifest.json':
        return route.fulfill({ body: '{"@type":"Manifest"}', contentType: 'application/json', headers: CORS });
      default:
        return route.fulfill({ status: 404, body: '{}', headers: CORS });
    }
  });
});

async function openFromTop(page: import('@playwright/test').Page, url: string) {
  await page.goto('/ja/');
  await page.getByLabel('TEI/XML または DTS の URL').fill(url);
  await page.getByTestId('home-open-form').getByRole('button').click();
}

test('a TEI URL opens in the viewer', async ({ page }) => {
  await openFromTop(page, 'https://dts.example.org/tei/sample.xml');
  await expect(page).toHaveURL(/\/ja\/viewer\/?\?u=https%3A%2F%2Fdts\.example\.org%2Ftei%2Fsample\.xml/);
});

test('a DTS entry point opens in the DTS browser', async ({ page }) => {
  await openFromTop(page, BASE);
  await expect(page).toHaveURL(new RegExp(`/ja/dts/?\\?base=${encodeURIComponent(BASE).replace(/\./g, '\\.')}$`));
  await expect(page.getByTestId('dts-base-summary')).toBeVisible();
});

test('a DTS collection URL finds its entry point and opens that collection', async ({ page }) => {
  const col = `${BASE}/collection?id=urn:kouigenjimonogatari.1`;
  await openFromTop(page, col);
  await expect(page).toHaveURL(/\/ja\/dts\/?\?base=.*&url=/);
  const q = new URL(page.url()).searchParams;
  expect(q.get('base')).toBe(BASE);
  expect(q.get('url')).toBe(col);
});

test('other JSON is refused with a message', async ({ page }) => {
  await openFromTop(page, 'https://dts.example.org/manifest.json');
  await expect(page.getByTestId('home-open-error')).toContainText('TEI/XML でも DTS でもない');
  await expect(page).toHaveURL(/\/ja\/?$/);
});

test('the two examples fill the box and open the viewer or the DTS browser', async ({ page }) => {
  await page.route('https://genji.ldas.jp/api/v2/dts', (route) =>
    route.fulfill({ body: fx('dts-entry.json'), contentType: 'application/json', headers: CORS }),
  );
  await page.route('https://tei-eaj.github.io/koui/data/01_with_wit_images.xml', (route) =>
    route.fulfill({ body: fx('sample.xml'), contentType: 'application/xml', headers: CORS }),
  );
  await page.goto('/ja/');
  const examples = page.getByTestId('home-open-examples');
  await examples.getByRole('button', { name: /DTS/ }).click();
  await expect(page).toHaveURL(/\/ja\/dts\/?\?base=https%3A%2F%2Fgenji\.ldas\.jp%2Fapi%2Fv2%2Fdts/);
  await page.goto('/ja/');
  await page.getByTestId('home-open-examples').getByRole('button', { name: /TEI/ }).click();
  await expect(page).toHaveURL(/\/ja\/viewer\/?\?u=https%3A%2F%2Ftei-eaj\.github\.io%2Fkoui%2Fdata%2F01_with_wit_images\.xml/);
});

// The image viewer package ships its own compiled Tailwind CSS. When it was loaded only by the viewer page,
// it stayed after client-side navigation back to the top and its w-full beat sm:w-auto:
// the "Open" button took the whole row and the URL field shrank to a few pixels.
test('the top form keeps its layout after coming back from the viewer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openFromTop(page, 'https://dts.example.org/tei/sample.xml');
  await expect(page).toHaveURL(/\/ja\/viewer\//);
  await page.locator('header').getByRole('link', { name: 'Awase', exact: true }).first().click();
  await expect(page).toHaveURL(/\/ja\/$/);
  const field = page.getByLabel('TEI/XML または DTS の URL');
  const button = page.getByTestId('home-open-form').getByRole('button');
  await expect(field).toBeVisible();
  const fw = (await field.boundingBox())!.width;
  const bw = (await button.boundingBox())!.width;
  expect(fw).toBeGreaterThan(bw * 3);
});
