import type { SaveData } from '../store/schema';
import { TUNING } from './tuning';

type Difficulty = SaveData['difficulty'];

/** Moves speed and static so practice stays near 85% correct. */
export function adapt(d: Difficulty, accuracy: number, unlockedUnit: number): Difficulty {
  const recent = [...d.recent, accuracy];
  if (recent.length < TUNING.adaptWindow) return { ...d, recent };
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  const base = { ...d, recent: [] };
  const speeds = TUNING.overallSpeeds;
  const at = Math.max(
    0,
    speeds.findLastIndex((s) => s <= d.overallWpm),
  );
  if (mean > TUNING.adaptUp) {
    const fastest = at === speeds.length - 1;
    const noiseAllowed = unlockedUnit >= TUNING.staticFromUnit && d.staticLevel < 3;
    if (noiseAllowed && (d.climbs >= 2 || fastest)) {
      return { ...base, staticLevel: d.staticLevel + 1, climbs: 0 };
    }
    if (fastest) return base;
    return { ...base, overallWpm: speeds[at + 1] as number, climbs: d.climbs + 1 };
  }
  if (mean < TUNING.adaptDown) {
    if (d.staticLevel > 0) return { ...base, staticLevel: d.staticLevel - 1, climbs: 0 };
    return { ...base, overallWpm: speeds[Math.max(0, at - 1)] as number, climbs: 0 };
  }
  return base;
}
