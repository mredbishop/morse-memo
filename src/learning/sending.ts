import { characterFor, patternOf } from '../morse/code';
import { TUNING } from './tuning';

const T = TUNING.send;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Turns press lengths (ms) into an internal pattern. */
export function classify(presses: number[], dotMs: number): string {
  if (presses.length === 0) return '';
  let threshold = dotMs * T.dashThreshold;
  const min = Math.min(...presses);
  const max = Math.max(...presses);
  // Slow or quick hands: a clear contrast inside the character beats the usual threshold.
  const oneSided = presses.every((p) => p > threshold) || presses.every((p) => p <= threshold);
  if (oneSided && max / min >= 2.2) threshold = Math.sqrt(min * max);
  return presses.map((p) => (p > threshold ? '-' : '.')).join('');
}

export interface SendResult {
  ok: boolean;
  sent: string | null;
  goodTiming: boolean;
  advice: string;
  dotMs: number;
}

export function gradeSend(target: string, presses: number[], dotMs: number): SendResult {
  const wanted = patternOf(target);
  const got = classify(presses, dotMs);
  const ok = got === wanted;
  const matches = presses.length === wanted.length;

  const dots = presses.filter((_, i) => wanted[i] === '.');
  const dashes = presses.filter((_, i) => wanted[i] === '-');
  const dot = dots.length ? mean(dots) : dotMs;
  const ratio = dashes.length ? mean(dashes) / dot : T.idealDash;
  const steady = dots.length < 2 || Math.max(...dots) / Math.min(...dots) <= 2;
  const goodTiming = ok && steady && ratio >= T.goodDash[0] && ratio <= T.goodDash[1];

  // Learn this person's pace whenever the number of taps matches.
  let nextDot = dotMs;
  if (matches && presses.length > 0) {
    const estimate = mean(presses.map((p, i) => (wanted[i] === '-' ? p / T.idealDash : p)));
    nextDot = dotMs + (estimate - dotMs) * T.adapt;
    nextDot = Math.round(Math.min(T.maxDotMs, Math.max(T.minDotMs, nextDot)));
  }

  let advice: string;
  if (goodTiming) advice = 'Lovely rhythm!';
  else if (presses.length < wanted.length) advice = 'A little short. Listen for every beat.';
  else if (presses.length > wanted.length) advice = 'A few too many taps. Listen once more.';
  else if (dashes.length && ratio < (ok ? T.goodDash[0] : 2.2)) advice = 'Hold the dah a little longer.';
  else if (ratio > T.goodDash[1]) advice = 'That dah lingered. Let go a bit sooner.';
  else if (!steady) advice = 'Keep each dit the same length.';
  else if (!ok && dots.length) advice = 'Make the dits short and light.';
  else advice = 'Keep that beat steady.';

  return { ok, sent: characterFor(got), goodTiming, advice, dotMs: nextDot };
}
