import { expect, test as base, type Page } from '@playwright/test';
import { characterFor } from '../src/morse/code';

/** Records the tones the app schedules, so tests can listen like a learner would. */
const RECORDER = () => {
  const w = window as unknown as { tones: { from: number; to: number }[] };
  w.tones = [];
  let latest: AudioParam | null = null;
  let from = 0;
  const original = AudioParam.prototype.linearRampToValueAtTime;
  AudioParam.prototype.linearRampToValueAtTime = function (value: number, at: number) {
    if (Math.abs(value - 0.8) < 1e-6) {
      if (latest !== this) w.tones = [];
      // oxlint-disable-next-line typescript/no-this-alias
      latest = this;
      from = at - 0.005;
    } else if (value === 0 && latest === this) w.tones.push({ from, to: at });
    return original.call(this, value, at);
  };
};

export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') problems.push(m.text());
      });
      await page.addInitScript(RECORDER);
      await use(problems);
      // Covers crashes and anything the security policy blocks.
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** The characters in the most recently scheduled sound. */
export async function listen(page: Page): Promise<string[]> {
  const tones = await page.evaluate(
    () => (window as unknown as { tones: { from: number; to: number }[] }).tones,
  );
  const out: string[] = [];
  let pattern = '';
  tones.forEach((t, i) => {
    pattern += t.to - t.from > 0.12 ? '-' : '.';
    const next = tones[i + 1];
    if (!next || next.from - t.to > 0.1) {
      out.push(characterFor(pattern) ?? '#');
      pattern = '';
    }
  });
  return out;
}

const forget = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { tones: unknown[] }).tones = [];
  });

/** Plays the open lesson to its results screen using only the keyboard. */
export async function playLesson(page: Page, answer: (heard: string) => string = (c) => c) {
  const stage = page.getByTestId('exercise');
  const feedback = page.getByTestId('feedback');
  const heading = page.getByRole('heading', {
    level: 1,
    name: /Lesson complete|is lit!|Nearly there|All caught up/,
  });
  const kinds = new Set<string>();
  for (let i = 0; i < 80; i++) {
    await expect(stage.or(heading).first()).toBeVisible();
    if (await heading.isVisible()) return kinds;
    const title = (await stage.getAttribute('aria-label')) ?? '';
    if (/^New sound|^This is/.test(title)) {
      kinds.add('introduce');
      await expect(page.getByRole('button', { name: 'Got it' })).toBeEnabled({ timeout: 15_000 });
      await forget(page);
      await page.getByRole('button', { name: 'Got it' }).press('Enter');
      await expect(stage).not.toHaveAttribute('aria-label', title);
      continue;
    }
    if (title.startsWith('Your turn')) {
      kinds.add('send');
      await expect(page.getByTestId('keyer')).toBeFocused();
      await page.keyboard.press('Space', { delay: 100 });
      await page.keyboard.press('Enter');
    } else {
      kinds.add(title);
      await expect.poll(() => listen(page).then((h) => h.length)).toBeGreaterThan(0);
      const heard = await listen(page);
      await expect(stage).toBeFocused();
      for (const c of heard) await page.keyboard.press(answer(c));
      // Messages can only be checked once they've played to the end.
      await expect(page.getByRole('button', { name: 'Check' })).toBeEnabled({ timeout: 45_000 });
      await page.keyboard.press('Enter');
    }
    await expect(feedback).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused();
    await forget(page);
    await page.keyboard.press('Enter');
    await expect(feedback).toBeHidden();
    await forget(page);
  }
  throw new Error('The lesson never finished');
}

export const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('morse-memo') ?? 'null'));
