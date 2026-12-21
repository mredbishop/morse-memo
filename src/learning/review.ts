import type { CharacterRecord, SaveData } from '../store/schema';
import { addDays, daysBetween } from './dates';
import { TUNING } from './tuning';

type Review = CharacterRecord['review'];

export const firstReview = (today: string): Review => ({ step: 0, dueOn: addDays(today, 1) });

export const isDue = (r: Review, today: string) => daysBetween(r.dueOn, today) >= 0;

export function reschedule(r: Review, today: string, ok: boolean, fast: boolean): Review {
  if (!ok) return firstReview(today);
  if (!isDue(r, today)) return r;
  const step = fast ? Math.min(TUNING.reviewDays.length - 1, r.step + 1) : r.step;
  return { step, dueOn: addDays(today, TUNING.reviewDays[step] ?? 14) };
}

/** Due characters, most overdue first. */
export const dueCharacters = (save: SaveData, today: string) =>
  Object.entries(save.characters)
    .filter(([, r]) => isDue(r.review, today))
    .sort(([, a], [, b]) => a.review.dueOn.localeCompare(b.review.dueOn))
    .map(([ch]) => ch);
