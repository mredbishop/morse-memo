import type { SaveData } from '../store/schema';
import type { CharacterAnswer } from './types';
import { TUNING } from './tuning';

export const SEED_PAIRS: [string, string][] = [
  ['H', 'S'],
  ['U', 'V'],
  ['B', 'D'],
  ['5', 'H'],
  ['4', 'V'],
  ['6', 'B'],
];

export const pairKey = (a: string, b: string) => [a, b].sort().join('>');
const parse = (key: string) => key.split('>') as [string, string];

/** Records evidence for or against each mix-up pair this answer touches. */
export function recordMixUps(mixUps: SaveData['mixUps'], a: CharacterAnswer): SaveData['mixUps'] {
  if (a.kind === 'sent') return mixUps;
  const touched = new Set(Object.keys(mixUps).filter((k) => a.ok && parse(k).includes(a.char)));
  if (!a.ok && a.heardAs && a.heardAs !== a.char) touched.add(pairKey(a.char, a.heardAs));
  if (touched.size === 0) return mixUps;
  const next = { ...mixUps };
  for (const key of touched) {
    const old = next[key] ?? { recent: [], streak: 0 };
    const streak = a.ok ? old.streak + 1 : 0;
    // Ten in a row clears the pair.
    if (streak >= TUNING.mixUpClears) delete next[key];
    else next[key] = { recent: [...old.recent, a.ok].slice(-TUNING.mixUpWindow), streak };
  }
  return next;
}

/** Pairs this learner really confuses, worst first. */
export function personalPairs(save: SaveData): [string, string][] {
  return Object.entries(save.mixUps)
    .map(([key, v]) => ({ key, misses: v.recent.filter((ok) => !ok).length }))
    .filter((x) => x.misses >= TUNING.mixUpMisses)
    .sort((a, b) => b.misses - a.misses)
    .map((x) => parse(x.key));
}

export function drillPairs(save: SaveData, known: string[]): [string, string][] {
  const ok = ([a, b]: [string, string]) => known.includes(a) && known.includes(b);
  const seen = new Set<string>();
  return [...personalPairs(save), ...SEED_PAIRS].filter((p) => {
    const key = pairKey(...p);
    if (!ok(p) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const partnersOf = (save: SaveData, ch: string, known: string[]) =>
  drillPairs(save, known)
    .filter((p) => p.includes(ch))
    .map(([a, b]) => (a === ch ? b : a));
