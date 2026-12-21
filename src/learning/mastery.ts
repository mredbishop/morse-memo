import type { CharacterRecord, RecentResults, SaveData } from '../store/schema';
import type { CharacterAnswer } from './types';
import { TUNING } from './tuning';

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export const limitFor = (kind: CharacterAnswer['kind']) =>
  kind === 'choice' ? TUNING.choiceMs : TUNING.typedMs;

/** Median response as a share of the limit: 1 or less is fast enough. */
export function paceOf(
  answers: { kind: CharacterAnswer['kind']; ms: number | null; slow?: boolean | undefined }[],
): number | null {
  return median(
    answers.flatMap((a) => (a.slow ? [99] : a.ms === null ? [] : [a.ms / limitFor(a.kind)])),
  );
}

export const isFast = (a: CharacterAnswer) =>
  !a.replayed && a.ms !== null && a.ms <= limitFor(a.kind);

export const accuracyOf = (r: RecentResults) =>
  r.recent.length === 0 ? 0 : r.recent.filter((x) => x.ok).length / r.recent.length;

export function isSolid(record: CharacterRecord | undefined, relaxed = false): boolean {
  if (!record || record.listen.recent.length < TUNING.solidMinimum) return false;
  if (accuracyOf(record.listen) < TUNING.solidAccuracy) return false;
  const pace = paceOf(record.listen.recent);
  return relaxed || (pace !== null && pace <= 1);
}

/** 0 to 1, for progress rings. */
export function masteryOf(record: CharacterRecord | undefined, relaxed = false): number {
  if (!record) return 0;
  if (isSolid(record, relaxed)) return 1;
  const practice = Math.min(1, record.listen.recent.length / TUNING.solidMinimum);
  return Math.min(0.95, practice * accuracyOf(record.listen));
}

export const knownCharacters = (save: SaveData) => Object.keys(save.characters);

export function weakest(save: SaveData, among: string[], n: number): string[] {
  const score = (ch: string) => {
    const r = save.characters[ch];
    if (!r) return -1;
    return masteryOf(r) - Math.min(1, (paceOf(r.listen.recent) ?? 2) / 4) * 0.5;
  };
  return [...among].sort((a, b) => score(a) - score(b)).slice(0, n);
}
