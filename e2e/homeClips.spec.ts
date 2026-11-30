import { test, expect, type Page } from '@playwright/test';

// The use-case clips on the top page must not all move at once: a clip plays only while
// its card is hovered or focused, and touch screens see only the still image.

const pausedStates = (page: Page) =>
  page.locator('main video').evaluateAll((vs) => vs.map((v) => (v as HTMLVideoElement).paused));

test('top-page clips stay still until their card is hovered', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/ja/');
  const videos = page.locator('main video');
  await videos.first().scrollIntoViewIfNeeded();
  expect(await videos.count()).toBeGreaterThan(1);
  await page.waitForTimeout(500);
  expect((await pausedStates(page)).every(Boolean)).toBe(true);

  await videos.first().hover();
  await expect.poll(async () => (await pausedStates(page))[0]).toBe(false);
  expect((await pausedStates(page)).slice(1).every(Boolean)).toBe(true);

  await page.mouse.move(0, 0);
  await expect.poll(async () => (await pausedStates(page))[0]).toBe(true);
});

test.describe('touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('top-page clips never play on a touch screen', async ({ page }) => {
    await page.goto('/ja/');
    const first = page.locator('main video').first();
    await first.scrollIntoViewIfNeeded();
    await first.hover();
    await page.waitForTimeout(800);
    expect((await pausedStates(page)).every(Boolean)).toBe(true);
  });
});
