import type { SaveData } from '../store/schema';
import { daysBetween } from './dates';
import { TUNING } from './tuning';

type Streak = SaveData['streak'];

export function extendStreak(s: Streak, today: string): { streak: Streak; freezesUsed: number } {
  // Same day, or the clock moved backwards: nothing gained, nothing lost.
  if (s.lastDay && daysBetween(s.lastDay, today) <= 0) return { streak: s, freezesUsed: 0 };
  const missed = s.lastDay ? daysBetween(s.lastDay, today) - 1 : 0;
  const saved = missed <= s.freezes;
  const freezesUsed = saved ? missed : 0;
  const current = saved ? s.current + 1 : 1;
  const earned = current % TUNING.freezeEvery === 0 ? 1 : 0;
  return {
    streak: {
      current,
      longest: Math.max(s.longest, current),
      lastDay: today,
      freezes: Math.min(TUNING.maxFreezes, s.freezes - freezesUsed + earned),
    },
    freezesUsed,
  };
}

/** The streak to show today, which is 0 once it can't be saved. */
export function visibleStreak(s: Streak, today: string): number {
  if (!s.lastDay) return 0;
  return daysBetween(s.lastDay, today) - 1 > s.freezes ? 0 : s.current;
}
