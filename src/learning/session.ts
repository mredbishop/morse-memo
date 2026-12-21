import { choicesFor, sameExercise } from './build';
import { paceOf } from './mastery';
import { between, type Random } from './random';
import { TUNING } from './tuning';
import type { Exercise, LessonPlan, Outcome } from './types';

export interface Session {
  plan: LessonPlan;
  queue: Exercise[];
  index: number;
  retries: Record<string, number>;
  /** Consecutive correct recognitions, per character. */
  recognised: Record<string, number>;
  outcomes: Outcome[];
}

export const startSession = (plan: LessonPlan): Session => ({
  plan,
  queue: plan.exercises,
  index: 0,
  retries: {},
  recognised: {},
  outcomes: [],
});

export const current = (s: Session) => s.queue[s.index];
export const isFinished = (s: Session) => s.index >= s.queue.length;
export const isExam = (plan: LessonPlan) => plan.type === 'checkpoint' || plan.type === 'testout';

/** Records an answer, queues a retry if needed and moves on. */
export function advance(
  s: Session,
  outcome: Outcome | null,
  known: string[],
  slow: boolean,
  random: Random,
): Session {
  const exercise = current(s);
  if (!exercise) return s;
  const queue = [...s.queue];
  const retries = { ...s.retries };
  const recognised = { ...s.recognised };

  if (outcome) {
    if (exercise.kind === 'recognise') {
      recognised[exercise.char] = outcome.ok ? (recognised[exercise.char] ?? 0) + 1 : 0;
    }
    const retryable = !isExam(s.plan) && s.plan.type !== 'mixups' && 'char' in exercise;
    if (retryable && (!outcome.ok || slow) && (retries[exercise.char] ?? 0) < TUNING.maxRetries) {
      retries[exercise.char] = (retries[exercise.char] ?? 0) + 1;
      const at = Math.min(queue.length, s.index + between(...TUNING.retryGap, random) + 1);
      // At the very end there may be nothing left to put in between.
      if (at > s.index + 1 || queue.length === s.index + 1) queue.splice(at, 0, exercise);
    }
  }

  const index = s.index + 1;
  // A retry can land next to its twin: bring something else forward instead.
  if (sameExercise(queue[index], exercise) && !queue.slice(index).some((e) => e.kind === 'introduce')) {
    const k = queue.findIndex((e, i) => i > index && !sameExercise(e, exercise));
    if (k > 0) [queue[index], queue[k]] = [queue[k] as Exercise, queue[index] as Exercise];
  }
  const next = queue[index];
  // New characters need two recognitions in a row before typing from memory.
  if (
    s.plan.type === 'pair' &&
    next?.kind === 'recall' &&
    s.plan.newCharacters.includes(next.char) &&
    (recognised[next.char] ?? 0) < 2 &&
    known.length > 1
  ) {
    queue[index] = { kind: 'recognise', char: next.char, choices: choicesFor(next.char, known, 2, random) };
  }
  return {
    ...s,
    queue,
    index,
    retries,
    recognised,
    outcomes: outcome ? [...s.outcomes, outcome] : s.outcomes,
  };
}

export interface Summary {
  accuracy: number;
  medianMs: number | null;
  passed: boolean;
  accurateEnough: boolean;
  fastEnough: boolean;
}

export function summarise(s: Session, relaxed = false): Summary {
  // Exams are judged on single characters; the closing message is the reward.
  const counted = isExam(s.plan) ? s.outcomes.filter((o) => 'char' in o.exercise) : s.outcomes;
  const answers = counted.flatMap((o) => o.answers);
  const timed = answers
    .flatMap((a) => (a.ms === null || a.kind === 'sent' ? [] : [a.ms]))
    .sort((a, b) => a - b);
  const accuracy = answers.length ? answers.filter((a) => a.ok).length / answers.length : 1;
  const pace = paceOf(answers.filter((a) => a.kind !== 'sent').map((a) => ({ ...a, slow: a.replayed })));
  const accurateEnough = accuracy >= TUNING.checkpointAccuracy;
  const fastEnough = relaxed || (pace !== null && pace <= 1);
  return {
    accuracy,
    medianMs: timed.length ? (timed[Math.floor(timed.length / 2)] as number) : null,
    accurateEnough,
    fastEnough,
    passed: !isExam(s.plan) || (accurateEnough && fastEnough),
  };
}
