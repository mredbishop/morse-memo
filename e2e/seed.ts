import type { Page } from '@playwright/test';
import { charactersUpTo, UNITS } from '../src/content/units';
import { lessonsIn } from '../src/content/lessons';
import { addDays, localDay } from '../src/learning/dates';
import { introduce } from '../src/learning/progress';
import { newSave, type SaveData } from '../src/store/schema';

/** Progress for someone who has passed the first `units` units. */
export function saveAfter(units: number, now = new Date()): SaveData {
  let save = newSave(now);
  const today = localDay(now);
  save.profile = { name: 'Robin', dailyGoalXp: 40, onboarded: true };
  if (units > 0) for (const c of charactersUpTo(units)) save = introduce(save, c, now);
  Object.values(save.characters).forEach((c, i) => {
    const recent = Array.from({ length: 12 }, (_, k) => ({ ok: k > i % 5, ms: 700, kind: 'typed' as const }));
    c.listen = { total: 12, correct: recent.filter((r) => r.ok).length, recent };
    c.review.dueOn = addDays(today, 3);
  });
  save.course.unlockedUnit = Math.min(8, units + 1);
  save.course.passed = UNITS.slice(0, units).map((u) => u.id);
  for (const u of save.course.passed)
    for (const l of lessonsIn(u)) {
      save.course.lessons[l.id] = {
        completions: 1,
        bestAccuracy: 0.95,
        lastAt: now.toISOString(),
        day: addDays(today, -1),
        dayCount: 1,
      };
    }
  for (let i = 1; i <= units * 4; i++) {
    save.xp.byDay[addDays(today, -i)] = 10 + ((i * 17) % 45);
    save.speedByDay[addDays(today, -i)] = Math.max(5, 12 - Math.floor(i / 4));
  }
  save.xp.total = units * 310;
  if (units)
    save.streak = { current: units * 4, longest: units * 4, lastDay: addDays(today, -1), freezes: 1 };
  save.lastBackupAt = now.toISOString();
  return save;
}

export async function open(page: Page, path: string, save?: SaveData) {
  if (save) {
    await page.addInitScript((s) => {
      if (!sessionStorage.getItem('seeded')) localStorage.setItem('morse-memo', s);
      sessionStorage.setItem('seeded', '1');
    }, JSON.stringify(save));
  }
  await page.goto(`/#${path}`);
}
