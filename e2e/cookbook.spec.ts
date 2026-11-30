import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Cookbook: every recipe is opened in /viewer with the default style (no xsl=) and its `expect` checks are run.
// Recipes with status "unsupported" are test.fixme: a later PR that adds the feature flips the status in
// content/cookbook/recipes.json and the test starts to run.
const registry = JSON.parse(readFileSync(path.join(__dirname, '../content/cookbook/recipes.json'), 'utf8'));
type Check = { selector: string; text?: string; css?: Record<string, string>; count?: number; attached?: boolean };
type Recipe = {
  id: string;
  category: string;
  viewer: { dir?: string; panes?: string; id?: string };
  expect: Check[];
  status: 'supported' | 'unsupported';
};
const recipes: Recipe[] = registry.recipes;
const categories: { id: string; title: { ja: string; en: string } }[] = registry.categories;

// the viewer needs an absolute ?u=, so point it at whatever server the test runs against
const baseOrigin = () => new URL(process.env.E2E_BASE_URL ?? 'http://localhost:3839').origin;

function viewerPath(r: Recipe): string {
  const q = [`u=${encodeURIComponent(`${baseOrigin()}/cookbook/${r.id}.xml`)}`];
  if (r.viewer.dir) q.push(`dir=${r.viewer.dir}`);
  if (r.viewer.panes) q.push(`panes=${r.viewer.panes}`);
  if (r.viewer.id) q.push(`id=${encodeURIComponent(r.viewer.id)}`);
  return `/en/viewer/?${q.join('&')}`;
}

for (const r of recipes) {
  // COOKBOOK_PROBE=1 runs the unsupported recipes too, to confirm they still fail (or to find ones that now pass)
  const run = r.status === 'unsupported' && !process.env.COOKBOOK_PROBE ? test.fixme : test;
  run(`recipe ${r.id} is displayed with the default style`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(viewerPath(r));
    await expect(page.getByTestId('load-error')).toHaveCount(0);
    await expect(page.getByTestId('text-pane').first()).toBeVisible();
    for (const check of r.expect) {
      const loc = page.locator(check.selector);
      if (check.count !== undefined) {
        await expect(loc, check.selector).toHaveCount(check.count);
        if (check.count === 0) continue;
      }
      const first = loc.first();
      await expect(first, check.selector).toBeAttached();
      if (check.text) await expect(first, check.selector).toContainText(check.text);
      for (const [prop, value] of Object.entries(check.css ?? {})) {
        await expect
          .poll(() => first.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop), { message: `${check.selector} ${prop}` })
          .toBe(value);
      }
      // anything that is not display:none should also be visible
      if (!check.attached && !Object.entries(check.css ?? {}).some(([p, v]) => p === 'display' && v === 'none')) {
        await expect(first, check.selector).toBeVisible();
      }
    }
    expect(errors).toEqual([]);
  });
}

test('choosing a line with @facs="#zone" moves the image pane to that zone', async ({ page }) => {
  const u = encodeURIComponent(`${baseOrigin()}/cookbook/facs-zone-line.xml`);
  await page.goto(`/en/viewer/?u=${u}&panes=text,image`);
  const image = page.getByTestId('image-pane');
  await expect(image).toBeVisible();
  await expect(page.getByTestId('place-images')).toHaveCount(0);
  await page.getByTestId('text-pane').getByText('The second line').click();
  await expect(page).toHaveURL(/[?&]id=l2(&|$)/);
  await expect(image).toHaveAttribute('data-xywh', '100,250,600,100');
  await expect(page.getByTestId('place-box').locator('rect')).toHaveAttribute('y', '250');
  await page.getByTestId('text-pane').getByText('The first line').click();
  await expect(image).toHaveAttribute('data-xywh', '100,100,600,100');
  // back to the whole page
  await page.getByRole('button', { name: 'Back to the page image' }).click();
  await expect(page.getByTestId('place-box')).toHaveCount(0);
});

test('sourceDoc: one page per surface, and choosing a zone shows that region of the page image', async ({ page }) => {
  const u = encodeURIComponent(`${baseOrigin()}/cookbook/source-doc.xml`);
  await page.goto(`/en/viewer/?u=${u}&panes=text,image`);
  const image = page.getByTestId('image-pane');
  const text = page.getByTestId('text-pane');
  await expect(image).toBeVisible();
  // three surfaces = three pages (not six zones), and the surface graphic is not drawn in the text pane
  await expect(text.locator('tei-pb')).toHaveCount(3);
  await expect(text.locator('img')).toHaveCount(0);
  await expect(image).not.toHaveAttribute('data-xywh', /./);
  await text.getByText('は夜。').click();
  await expect(page).toHaveURL(/[?&]id=s1z2(&|$)/);
  await expect(image).toHaveAttribute('data-xywh', '100,300,600,150');
  await expect(page.getByTestId('place-box').locator('rect')).toHaveAttribute('y', '300');
  // a zone on the second surface
  await text.getByText('は夕暮れ。').click();
  await expect(page).toHaveURL(/[?&]id=s2z1(&|$)/);
  await expect(image).toHaveAttribute('data-xywh', '100,100,600,150');
});

test('the Cookbook page lists every recipe by category, with the status and links', async ({ page }) => {
  await page.goto('/en/cookbook/');
  await expect(page.getByRole('heading', { level: 1, name: 'Cookbook' })).toBeVisible();
  await expect(page.getByTestId('recipe-card')).toHaveCount(recipes.length);
  for (const c of categories) await expect(page.getByRole('heading', { level: 2, name: new RegExp(c.title.en) })).toBeVisible();
  const card = page.locator('#hi-rend');
  await expect(card.getByTestId('recipe-status')).toHaveAttribute('data-status', 'supported');
  await expect(card.getByRole('link', { name: 'TEI/XML' })).toHaveAttribute('href', '/cookbook/hi-rend.xml');
  await expect(card.getByRole('link', { name: 'Open in Awase' })).toHaveAttribute('href', /\/viewer\/?\?u=http.*cookbook%2Fhi-rend\.xml/);
  await expect(page.locator('#source-doc').getByTestId('recipe-status')).toHaveAttribute('data-status', 'supported');
});

test('a recipe page shows the TEI source, the chapter link and the viewer / DTS links', async ({ page }) => {
  await page.goto('/en/cookbook/hi-rend/');
  await expect(page.getByRole('heading', { level: 1, name: /@rend/ })).toBeVisible();
  await expect(page.getByTestId('recipe-source')).toContainText('<hi rend="bold">bold</hi>');
  await expect(page.getByRole('link', { name: 'TEI Guidelines: CO' })).toHaveAttribute('href', /tei-p5-doc\/en\/html\/CO\.html$/);
  await expect(page.getByRole('link', { name: 'Open in Awase' })).toHaveAttribute('href', /\/viewer\/?\?u=http.*hi-rend\.xml/);
  await expect(page.getByRole('link', { name: 'Open in DTS catalog' })).toHaveAttribute('href', /\/dts\/?\?base=.*cookbook%2Fdts%2Findex\.json/);
  await expect(page.getByTestId('recipe-note')).toHaveCount(0);
});

test('the DTS browser opens the Cookbook entry point and lists the categories', async ({ page }) => {
  const entry = `${baseOrigin()}/cookbook/dts/index.json`;
  await page.goto(`/en/dts/?base=${encodeURIComponent(entry)}`);
  for (const c of categories) await expect(page.getByRole('link', { name: c.title.en }).first()).toBeVisible();
  // into a category, then a recipe, then its viewer link
  await page.getByRole('link', { name: categories[1].title.en }).first().click();
  await expect(page).toHaveURL(/collection%2Fcore\.json/);
  await page.getByRole('link', { name: /Highlighting with @rend/ }).first().click();
  await expect(page.getByRole('heading', { level: 2, name: /Highlighting with @rend/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open in viewer' }).first()).toHaveAttribute('href', /hi-rend\.xml/);
});

test('the DTS browser hides unit-level open links when the document template has no ref', async ({ page }) => {
  const entry = `${baseOrigin()}/cookbook/dts/index.json`;
  const url = `${baseOrigin()}/cookbook/dts/collection/source-doc.json`;
  await page.goto(`/en/dts/?base=${encodeURIComponent(entry)}&url=${encodeURIComponent(url)}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Citable units' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Toggle units below/ }).first()).toBeVisible();
  // the resource-level link stays; no unit carries one
  await expect(page.getByRole('link', { name: 'Open in viewer' })).toHaveCount(1);
});
