import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './helpers';
import { open, saveAfter } from './seed';

const SCREENS = [
  '/',
  '/practice',
  '/codebook',
  '/progress',
  '/settings',
  '/review',
  '/lesson/u6-words',
  '/lesson/u1-pair1',
  '/test-out/8',
  '/practice/message',
  '/practice/key',
  '/practice/radio',
  '/practice/speed',
];

for (const theme of ['night', 'day'] as const) {
  for (const path of SCREENS) {
    test(`${path} is accessible in ${theme} mode @desktop`, async ({ page }) => {
      const save = saveAfter(7);
      save.settings.theme = theme;
      save.settings.motion = 'reduced';
      await open(page, path, save);
      await expect(page.getByTestId('splash')).toBeHidden();
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        violations.map(
          (v) =>
            `${v.id}: ${v.nodes
              .slice(0, 3)
              .map((n) => n.target + ' ' + n.failureSummary)
              .join(' | ')}`,
        ),
      ).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
    });
  }
}

for (const path of ['/lesson/u8-shorthand1', '/practice/stream', '/practice/radio', '/review']) {
  test(`${path} fits a small phone without scrolling`, async ({ page }) => {
    const save = saveAfter(8);
    for (const c of Object.values(save.characters)) c.review.dueOn = '2020-01-01';
    await open(page, path, save);
    await expect(page.getByTestId('exercise')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
    ).toBeLessThanOrEqual(0);
  });
}

test('welcome is accessible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test('the board opens at the current square, with Dit on it', async ({ page }) => {
  await open(page, '/', saveAfter(4));
  const square = page.getByRole('link', { name: /up next/ });
  await expect(square).toBeInViewport();
  await expect(page.getByTestId('token')).toBeInViewport();
});

test('the start screen shows the name for about three seconds', async ({ page }) => {
  await open(page, '/', saveAfter(1));
  const splash = page.getByTestId('splash');
  await expect(splash.getByRole('heading', { name: 'Morse Memo' })).toBeVisible();
  const from = Date.now();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await expect(splash).toBeHidden();
  expect(Date.now() - from).toBeGreaterThan(2000);
  expect(Date.now() - from).toBeLessThan(4500);
  await expect(page.getByRole('heading', { name: 'Harbour map' })).toBeAttached();
});

test('a tap skips the start screen', async ({ page }) => {
  await open(page, '/', saveAfter(1));
  await page.getByTestId('splash').click();
  await expect(page.getByRole('heading', { name: 'Harbour map' })).toBeAttached({ timeout: 1000 });
});
