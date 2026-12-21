import { expect, playLesson, saved, test } from './helpers';
import { open, saveAfter } from './seed';

test('a new learner finishes their first lesson by keyboard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s go' }).press('Enter');
  await page.getByRole('button', { name: 'Continue' }).press('Enter');
  await page.getByLabel('Your name (optional)').fill('Robin');
  await page.getByRole('button', { name: 'Learn my first letters' }).press('Enter');
  const kinds = await playLesson(page);
  expect([...kinds].sort()).toEqual(
    ['Decode the word', 'Type what you hear', 'Which one did you hear?', 'introduce', 'send'].sort(),
  );
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('link', { name: 'Continue: A N' })).toBeVisible();
  const save = await saved(page);
  expect(save.streak.current).toBe(1);
  expect(Object.keys(save.characters).sort()).toEqual(['E', 'T']);
  expect(save.milestones['first-character']).toBeTruthy();
});

const atCheckpoint = () => {
  const save = saveAfter(1);
  save.course.passed = [];
  save.course.unlockedUnit = 1;
  delete save.course.lessons['u1-checkpoint'];
  return save;
};

test('passing a checkpoint lights the unit and opens the next', async ({ page }) => {
  await open(page, '/lesson/u1-checkpoint', atCheckpoint());
  await playLesson(page);
  await expect(page.getByRole('heading', { name: 'Lantern Bay is lit!' })).toBeVisible();
  await page.getByRole('button', { name: 'See the harbour' }).click();
  await expect(page.getByText('Look at that glow!')).toBeVisible();
  await expect(page.getByRole('link', { name: /Continue: I\s+M/ })).toBeVisible();
});

test('failing a checkpoint offers a tune-up and keeps the unit shut', async ({ page }) => {
  await open(page, '/lesson/u1-checkpoint', atCheckpoint());
  await playLesson(page, (c) => (c === 'E' ? 'T' : 'E'));
  await expect(page.getByRole('heading', { name: 'Nearly there' })).toBeVisible();
  expect((await saved(page)).course.unlockedUnit).toBe(1);
  await page.getByRole('button', { name: 'Start a tune-up' }).click();
  await expect(page.getByTestId('exercise')).toBeVisible();
});

test('an experienced learner tests out of locked units', async ({ page }) => {
  await open(page, '/', saveAfter(0));
  await page.getByRole('button', { name: /Echo Island/ }).click();
  await page.getByRole('link', { name: 'Test out of this unit' }).click();
  await expect(page.getByTestId('exercise')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeHidden();
  await playLesson(page);
  await expect(page.getByRole('heading', { name: 'Echo Island is lit!' })).toBeVisible();
  expect((await saved(page)).course).toMatchObject({ unlockedUnit: 4, passed: [1, 2, 3] });
});

test('reviews arrive when they are due', async ({ page }) => {
  await open(page, '/review', saveAfter(1));
  await expect(page.getByText('Nothing’s due today')).toBeVisible();
  await page.clock.setSystemTime(Date.now() + 4 * 86_400_000);
  await page.goto('/#/');
  await page.reload();
  await page.getByRole('link', { name: 'Review: 4 sounds are ready' }).click();
  await playLesson(page);
  await expect(page.getByRole('heading', { name: 'All caught up' })).toBeVisible();
  expect((await saved(page)).characters.E.review.step).toBe(1);
});

test('locked lessons and unknown pages lead back to the map', async ({ page }) => {
  await open(page, '/lesson/u5-story', saveAfter(1));
  await expect(page.getByText('That lesson opens once you finish')).toBeVisible();
  await page.goto('/#/nonsense');
  await expect(page.getByRole('heading', { name: 'Harbour map' })).toBeAttached();
});

test('practice modes run', async ({ page }) => {
  await open(page, '/practice/radio', saveAfter(8));
  await expect(page.getByRole('heading', { name: 'Who’s calling?' })).toBeVisible();
  await page.goto('/#/practice/stream');
  await expect(page.getByRole('heading', { name: 'Copy what you hear' })).toBeVisible();
  await page.goto('/#/practice/speed');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: '0 correct' })).toBeVisible();
  await page.goto('/#/practice/key');
  await expect(page.getByTestId('keyer')).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Space', { delay: 60 });
  await expect(page.getByRole('log')).toContainText('S');
});
