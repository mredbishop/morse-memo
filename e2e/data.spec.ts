import { readFile } from 'node:fs/promises';
import { expect, saved, test } from './helpers';
import { open, saveAfter } from './seed';

test('backup, reset, restore and undo', async ({ page }) => {
  await open(page, '/settings', saveAfter(3));
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup', exact: true }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^morse-memo-backup-\d{4}-\d\d-\d\d\.json$/);
  const before = await saved(page);
  const text = await readFile(await file.path(), 'utf8');

  await page.getByRole('button', { name: 'Reset progress' }).click();
  await expect(page.getByRole('button', { name: 'Erase everything' })).toBeDisabled();
  await page.getByLabel('Type RESET to confirm').fill('RESET');
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await page.getByRole('button', { name: 'I have a backup' }).click();

  await page
    .getByTestId('backup-file')
    .setInputFiles({ name: 'holiday.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText("This isn't a backup from Morse Memo")).toBeVisible();
  await page
    .getByTestId('backup-file')
    .setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByRole('row', { name: 'Total XP 0 930' })).toBeVisible();
  await page.getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText('Ahoy, Robin!')).toBeVisible();
  expect(await saved(page)).toEqual(before);

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Undo restore' }).click();
  await expect(page.getByText('Restore undone.')).toBeVisible();
  expect((await saved(page)).xp.total).toBe(0);
});

test('damaged progress is kept until the learner decides', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('morse-memo', '{"version":1,'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your saved progress is damaged' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('morse-memo'))).toBe('{"version":1,');
});

test('a message link opens on another device', async ({ page, browser }) => {
  await open(page, '/practice/message', saveAfter(1));
  await page.getByLabel('Your message').fill('Meet at 9?');
  const link = await page.getByLabel('Link', { exact: true }).inputValue();
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await friend.getByLabel('What did you hear?').fill('meet at 8?');
  await friend.getByRole('button', { name: 'Check' }).click();
  await expect(friend.getByRole('heading', { name: '88% correct' })).toBeVisible();
  await expect(friend.getByTestId('message')).toHaveText('MEET AT 9?');
  await friend.goto(link.slice(0, -6));
  await expect(friend.getByRole('heading', { name: 'Lost at sea' })).toBeVisible();
  await friend.context().close();
});

test('installs, and works with no connection', async ({ page, context }) => {
  await open(page, '/', saveAfter(8));
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    return link ? (await fetch(link.href)).json() : null;
  });
  expect(manifest).toMatchObject({
    name: 'Morse Memo',
    short_name: 'Morse Memo',
    display: 'standalone',
    start_url: './',
    scope: './',
  });
  for (const icon of manifest.icons) expect((await page.request.get(`/${icon.src}`)).ok()).toBe(true);

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Harbour map' })).toBeAttached();
  // Every screen, including ones never opened while online.
  for (const [path, text] of [
    ['/practice', 'Practice'],
    ['/codebook', 'Codebook'],
    ['/progress', 'Progress'],
    ['/settings', 'Settings'],
    ['/lesson/u4-words', 'Type what you hear'],
    ['/practice/radio', 'Who’s calling?'],
    ['/review', 'Daily review'],
  ] as const) {
    await page.goto(`/#${path}`);
    await expect(page.getByRole('heading', { name: text, exact: true, level: 1 })).toBeVisible();
  }
  const fonts = await page.evaluate(async () => {
    const loaded = await Promise.all(
      ['16px "Fredoka Variable"', '16px "Nunito Variable"', '16px "JetBrains Mono Variable"'].map((f) =>
        document.fonts.load(f),
      ),
    );
    return loaded.map((f) => f.length);
  });
  expect(fonts).toEqual([1, 1, 1]);
});

test('shorter gaps can be chosen, heard and kept', async ({ page }) => {
  const longestGap = () =>
    page.evaluate(() => {
      const { tones } = window as unknown as { tones: { from: number; to: number }[] };
      return Math.max(0, ...tones.slice(1).map((t, i) => t.from - (tones[i]?.to ?? 0)));
    });
  await open(page, '/settings', saveAfter(3));
  await page.getByRole('button', { name: 'Hear an example' }).click();
  await expect.poll(longestGap).toBeCloseTo(1.6, 1);
  await page.getByRole('slider', { name: 'Gaps between letters' }).press('End');
  await expect(page.getByText('0.18 s')).toBeVisible();
  await expect(page.getByLabel('Adjust the gaps for me as I improve')).not.toBeChecked();
  await page.getByRole('button', { name: 'Hear an example' }).click();
  await expect.poll(longestGap).toBeCloseTo(0.18, 1);
  await page.goto('/#/practice/stream');
  await page.reload();
  await expect(page.getByText('20 WPM')).toBeVisible();
});
