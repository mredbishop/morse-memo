import type { SaveData } from '../store/schema';
import { daysBetween } from './dates';

type Streak = SaveData['streak'];

export function extendStreak(s: Streak, today: string): Streak {
  const days = s.lastDay ? daysBetween(s.lastDay, today) : null;
  // Same day, or the clock moved backwards: nothing gained, nothing lost.
  if (days !== null && days <= 0) return s;
  const current = days === 1 ? s.current + 1 : 1;
  return { current, longest: Math.max(s.longest, current), lastDay: today };
}

/** The streak to show today, which is 0 once a whole day has been missed. */
export function visibleStreak(s: Streak, today: string): number {
  if (!s.lastDay) return 0;
  return daysBetween(s.lastDay, today) > 1 ? 0 : s.current;
}
