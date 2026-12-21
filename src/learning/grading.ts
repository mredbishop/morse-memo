import type { CharacterAnswer, Exercise, Outcome } from './types';

export interface Aligned {
  char: string;
  given: string | null;
}

/**
 * Lines the answer up with the message, so one missed letter doesn't spoil the rest.
 * Where several fits are equally good, the earliest wins: "AN" for "AN ANT" is the first word.
 */
export function align(expected: string[], given: string[]): Aligned[] {
  const rows = expected.length + 1;
  const cols = given.length + 1;
  const cost = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  const at = (i: number, j: number) => cost[i]?.[j] ?? Infinity;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const swap = at(i - 1, j - 1) + (expected[i - 1] === given[j - 1] ? 0 : 1);
      (cost[i] as number[])[j] = Math.min(swap, at(i - 1, j) + 1, at(i, j - 1) + 1);
    }
  }
  const out: Aligned[] = [];
  let i = expected.length;
  let j = given.length;
  while (i > 0) {
    const char = expected[i - 1] as string;
    const same = j > 0 && char === given[j - 1];
    if (at(i, j) === at(i - 1, j) + 1) {
      out.unshift({ char, given: null });
      i--;
    } else if (j > 0 && at(i, j) === at(i - 1, j - 1) + (same ? 0 : 1)) {
      out.unshift({ char, given: given[j - 1] as string });
      i--;
      j--;
    } else j--;
  }
  return out;
}

export function gradeSingle(
  exercise: Extract<Exercise, { char: string }>,
  given: string | null,
  ms: number | null,
  replayed: boolean,
): Outcome {
  const ok = given === exercise.char;
  const kind: CharacterAnswer['kind'] = exercise.kind === 'recognise' ? 'choice' : 'typed';
  return {
    exercise,
    ok,
    accuracy: ok ? 1 : 0,
    given: given ? [given] : [],
    answers: [{ char: exercise.char, kind, ok, ms, heardAs: ok ? null : given, replayed }],
  };
}

export function gradeCopy(
  exercise: Extract<Exercise, { kind: 'copy' }>,
  expected: string[],
  given: string[],
): Outcome {
  const wanted = expected.filter((t) => t !== ' ');
  const typed = given.filter((t) => t !== ' ');
  const aligned = align(wanted, typed);
  const right = aligned.filter((a) => a.char === a.given).length;
  const extras = Math.max(0, typed.length - aligned.filter((a) => a.given !== null).length);
  return {
    exercise,
    given: typed,
    ok: right === wanted.length && extras === 0,
    accuracy: Math.max(0, right - extras) / Math.max(1, wanted.length),
    answers: aligned.map((a) => ({
      char: a.char,
      kind: 'typed',
      ok: a.char === a.given,
      ms: null,
      heardAs: a.char === a.given ? null : a.given,
    })),
  };
}
