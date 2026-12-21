import { describe, expect, it } from 'vitest';
import { LESSONS, lessonById } from '../content/lessons';
import { charactersUpTo } from '../content/units';
import { patternOf, tokenize } from '../morse/code';
import { emptyResults, newSave, saveSchema, type SaveData } from '../store/schema';
import { buildLesson, buildMixUps, buildReview, buildTestOut, buildTuneUp, copyTexts } from './build';
import { addDays, daysBetween, localDay } from './dates';
import { adapt } from './difficulty';
import { align, gradeCopy, gradeSingle } from './grading';
import { isSolid } from './mastery';
import { award } from './milestones';
import { drillPairs, personalPairs, recordMixUps } from './mixups';
import { completeLesson, introduce, isLessonOpen, nextLesson, recordOutcome } from './progress';
import { seeded } from './random';
import { dueCharacters, reschedule } from './review';
import { classify, gradeSend } from './sending';
import { advance, current, isFinished, startSession, summarise } from './session';
import { extendStreak, visibleStreak } from './streak';
import type { Exercise, LessonPlan, Outcome } from './types';

const now = new Date(2026, 11, 21, 12);
const today = localDay(now);
const lesson = (id: string) => {
  const l = lessonById(id);
  if (!l) throw new Error(id);
  return l;
};
const knowing = (chars: string[], save = newSave(now)) => chars.reduce((s, c) => introduce(s, c, now), save);

/** Plays a whole plan with a learner who is right `skill` of the time. */
function play(save: SaveData, plan: LessonPlan, skill: number, ms: number, random: () => number, at = now) {
  let session = startSession(plan);
  const answered = new Set<string>();
  let steps = 0;
  const kinds: Exercise[] = [];
  while (!isFinished(session)) {
    if (++steps > 200) throw new Error('Lesson never ends');
    const e = current(session) as Exercise;
    kinds.push(e);
    let outcome: Outcome | null = null;
    const good = random() < skill;
    if (e.kind === 'introduce') save = introduce(save, e.char, at);
    else if (e.kind === 'copy') {
      const want = tokenize(e.text);
      outcome = gradeCopy(e, want, good ? want : want.slice(1));
    } else if (e.kind === 'send') {
      outcome = {
        exercise: e,
        ok: good,
        accuracy: good ? 1 : 0,
        given: [],
        answers: [{ char: e.char, kind: 'sent', ok: good, ms: null, heardAs: null }],
      };
    } else outcome = gradeSingle(e, good ? e.char : e.char === 'E' ? 'T' : 'E', ms, false);
    if (outcome) {
      save = recordOutcome(save, outcome, { now: at, answered, adaptive: true }).save;
      outcome.answers.forEach((a) => answered.add(a.char));
    }
    session = advance(session, outcome, Object.keys(save.characters), ms > 1600, random);
  }
  return { save, session, kinds };
}

describe('whole course', () => {
  it('can be completed in order by a good learner', () => {
    const random = seeded(1);
    let save = newSave(now);
    const done: string[] = [];
    for (let id = nextLesson(save); id; id = nextLesson(save)) {
      expect(isLessonOpen(save, id)).toBe(true);
      const plan = buildLesson(lesson(id), save, random);
      const r = play(save, plan, 1, 700, random);
      const sum = summarise(r.session);
      save = completeLesson(r.save, plan, sum.accuracy, sum.passed, now).save;
      done.push(id);
      expect(done.length).toBeLessThanOrEqual(46);
    }
    expect(done).toEqual(LESSONS.map((l) => l.id));
    expect(save.course.passed).toHaveLength(8);
    expect(Object.keys(save.characters)).toHaveLength(43);
    expect(saveSchema.safeParse(save).success).toBe(true);
    expect(JSON.stringify(save).length).toBeLessThan(200_000);
  });

  it('never traps a struggling learner', () => {
    const random = seeded(2);
    let save = newSave(now);
    for (const id of ['u1-pair1', 'u1-pair2', 'u1-words', 'u1-story']) {
      const plan = buildLesson(lesson(id), save, random);
      const r = play(save, plan, 0.3, 4000, random);
      save = completeLesson(r.save, plan, 0.3, true, now).save;
    }
    const plan = buildLesson(lesson('u1-checkpoint'), save, random);
    const failed = play(save, plan, 0.4, 900, random);
    const sum = summarise(failed.session);
    expect(sum.passed).toBe(false);
    save = completeLesson(failed.save, plan, sum.accuracy, false, now).save;
    expect(save.course.unlockedUnit).toBe(1);
    expect(nextLesson(save)).toBe('u1-checkpoint');
    save = play(save, buildTuneUp(1, save, random), 0.9, 900, random).save;
    const retry = play(save, buildLesson(lesson('u1-checkpoint'), save, random), 1, 900, random);
    expect(completeLesson(retry.save, plan, 1, summarise(retry.session).passed, now).unlockedUnit).toBe(2);
  });

  it('builds every lesson soundly', () => {
    for (let seed = 0; seed < 12; seed++) {
      const random = seeded(seed);
      for (const def of LESSONS) {
        const before = LESSONS.slice(0, LESSONS.indexOf(def)).flatMap((l) => l.newCharacters);
        const plan = buildLesson(def, knowing(before), random);
        const known = new Set(before);
        plan.exercises.forEach((e, i) => {
          if (e.kind === 'introduce') known.add(e.char);
          const used = e.kind === 'copy' ? tokenize(e.text) : [e.char];
          expect(
            used.filter((c) => c !== ' ' && !known.has(c)),
            `${def.id} ${JSON.stringify(e)}`,
          ).toEqual([]);
          if (e.kind === 'recognise') {
            expect(e.choices).toContain(e.char);
            expect(new Set(e.choices).size).toBe(e.choices.length);
            expect([2, 4]).toContain(e.choices.length);
          }
          const prev = plan.exercises[i - 1];
          if (prev && !('story' in e)) expect(JSON.stringify(prev)).not.toBe(JSON.stringify(e));
        });
      }
    }
  });

  it('asks for two recognitions in a row before typing', () => {
    const random = seeded(5);
    const { kinds } = play(
      newSave(now),
      buildLesson(lesson('u1-pair1'), newSave(now), random),
      0.2,
      500,
      random,
    );
    const run: Record<string, number> = {};
    for (const e of kinds) if (e.kind === 'recognise') run[e.char] = (run[e.char] ?? 0) + 1;
    expect(run.E).toBeGreaterThan(2);
  });
});

describe('test-out', () => {
  it('covers everything, and unlocks units and reviews', () => {
    const plan = buildTestOut(3, seeded(1));
    expect(plan.exercises).toHaveLength(24);
    expect(new Set(plan.exercises.map((e) => ('char' in e ? e.char : '')))).toEqual(
      new Set(charactersUpTo(3)),
    );
    const done = completeLesson(newSave(now), plan, 1, true, now).save;
    expect(done.course).toMatchObject({ unlockedUnit: 4, passed: [1, 2, 3] });
    expect(done.characters.L?.review.dueOn).toBe(addDays(today, 1));
    expect(completeLesson(newSave(now), plan, 0.5, false, now).save.course.unlockedUnit).toBe(1);
  });
  it('fails replayed answers on speed unless timing is relaxed', () => {
    let s = startSession(buildTestOut(1, seeded(1)));
    while (!isFinished(s)) {
      const e = current(s) as Extract<Exercise, { char: string }>;
      s = advance(s, gradeSingle(e, e.char, null, true), [], false, seeded(1));
    }
    expect(summarise(s).passed).toBe(false);
    expect(summarise(s, true).passed).toBe(true);
  });
});

describe('review', () => {
  it('steps through 1, 3, 7 and 14 days, and resets on a miss', () => {
    let r = { step: 0, dueOn: today };
    let day = today;
    for (const gap of [3, 7, 14, 14]) {
      r = reschedule(r, day, true, true);
      expect(daysBetween(day, r.dueOn)).toBe(gap);
      day = r.dueOn;
    }
    expect(reschedule(r, day, false, false)).toEqual({ step: 0, dueOn: addDays(day, 1) });
  });
  it('repeats the interval when slow, and ignores early answers', () => {
    expect(reschedule({ step: 1, dueOn: today }, today, true, false)).toEqual({
      step: 1,
      dueOn: addDays(today, 3),
    });
    const early = { step: 2, dueOn: addDays(today, 4) };
    expect(reschedule(early, today, true, true)).toBe(early);
  });
  it('only lets the first answer in a session move the schedule', () => {
    const save = knowing(['E', 'T']);
    const later = new Date(2026, 11, 22, 9);
    const e: Exercise = { kind: 'recall', char: 'E' };
    const first = recordOutcome(save, gradeSingle(e, 'E', 500, false), { now: later, answered: new Set() });
    expect(first.save.characters.E?.review.step).toBe(1);
    expect(first.xp).toBe(3);
    const second = recordOutcome(first.save, gradeSingle(e, 'T', 500, false), {
      now: later,
      answered: new Set(['E']),
    });
    expect(second.save.characters.E?.review.step).toBe(1);
  });
  it('puts the most overdue first', () => {
    const save = knowing(['E', 'T', 'A']);
    (save.characters.A as { review: object }).review = { step: 0, dueOn: '2026-12-01' };
    expect(dueCharacters(save, addDays(today, 1))[0]).toBe('A');
    expect(buildReview(save, today, seeded(1)).exercises[0]).toMatchObject({ char: 'A' });
  });
});

describe('grading', () => {
  it('forgives one missed letter', () => {
    expect(align([...'HELLO'], [...'HELO']).filter((a) => a.char === a.given)).toHaveLength(4);
    const o = gradeCopy({ kind: 'copy', text: 'STORM' }, [...'STORM'], [...'TORM']);
    expect(o.accuracy).toBeCloseTo(0.8);
    expect(o.answers[0]).toMatchObject({ char: 'S', ok: false, heardAs: null });
  });
  it('spots swaps, ignores spaces and marks down extras', () => {
    expect(gradeCopy({ kind: 'copy', text: 'HI' }, ['H', 'I'], ['S', 'I']).answers[0]?.heardAs).toBe('S');
    expect(gradeCopy({ kind: 'copy', text: 'A T' }, ['A', ' ', 'T'], ['A', 'T']).ok).toBe(true);
    expect(gradeCopy({ kind: 'copy', text: 'AT' }, ['A', 'T'], [...'AETE']).ok).toBe(false);
  });
});

describe('sending', () => {
  it('reads presses', () => {
    expect(classify([100, 340], 120)).toBe(patternOf('A'));
    expect(classify([300, 900], 120)).toBe(patternOf('A'));
    expect(classify([40, 130], 120)).toBe(patternOf('A'));
    expect(classify([100], 120)).toBe(patternOf('E'));
  });
  it('praises good timing and adapts to pace', () => {
    expect(gradeSend('A', [120, 360], 120)).toMatchObject({ ok: true, goodTiming: true, dotMs: 120 });
    expect(gradeSend('A', [200, 600], 120).dotMs).toBeGreaterThan(120);
    expect(gradeSend('A', [120, 180], 120)).toMatchObject({
      ok: false,
      advice: 'Hold the dah a little longer.',
    });
    expect(gradeSend('S', [100, 100], 120)).toMatchObject({ ok: false, sent: 'I' });
  });
});

describe('mastery and difficulty', () => {
  const results = (n: number, ok: number, ms: number) => ({
    total: n,
    correct: ok,
    recent: Array.from({ length: n }, (_, i) => ({ ok: i < ok, ms, kind: 'typed' as const })),
  });
  const record = (listen: ReturnType<typeof results>) => ({
    introducedAt: '',
    listen,
    send: emptyResults(),
    review: { step: 0, dueOn: today },
  });
  it('needs ten answers, accuracy and speed', () => {
    expect(isSolid(record(results(9, 9, 500)))).toBe(false);
    expect(isSolid(record(results(10, 9, 1500)))).toBe(true);
    expect(isSolid(record(results(10, 8, 500)))).toBe(false);
    expect(isSolid(record(results(10, 10, 2500)))).toBe(false);
    expect(isSolid(record(results(10, 10, 2500)), true)).toBe(true);
  });
  it('raises speed, then static, and drops static first', () => {
    let d = newSave(now).difficulty;
    const run = (acc: number, unit = 4) => {
      for (let i = 0; i < 12; i++) d = adapt(d, acc, unit);
      return d;
    };
    expect(run(1).overallWpm).toBe(6);
    expect(run(0.85).overallWpm).toBe(6);
    expect(run(1).overallWpm).toBe(7);
    expect(run(1)).toMatchObject({ overallWpm: 7, staticLevel: 1 });
    expect(run(0.5)).toMatchObject({ overallWpm: 7, staticLevel: 0 });
    expect(run(0.5).overallWpm).toBe(6);
    d = newSave(now).difficulty;
    expect(run(0).overallWpm).toBe(5);
  });
  it('matches a partial answer to the start of the message', () => {
    const o = gradeCopy({ kind: 'copy', text: 'AN ANT ATE' }, [...'AN ANT ATE'], ['A', 'N']);
    expect(o.answers.map((a) => a.ok)).toEqual([true, true, ...Array<boolean>(6).fill(false)]);
  });
  it('leaves the gaps alone when the learner has chosen them', () => {
    const run = (autoGaps: boolean) => {
      let save = knowing(['E', 'T']);
      save = { ...save, settings: { ...save.settings, autoGaps } };
      const e = { kind: 'copy' as const, text: 'TEE' };
      for (let i = 0; i < 12; i++) {
        const outcome = gradeCopy(e, [...'TEE'], [...'TEE']);
        save = recordOutcome(save, outcome, { now, answered: new Set(), adaptive: true }).save;
      }
      return save.difficulty.overallWpm;
    };
    expect(run(true)).toBe(6);
    expect(run(false)).toBe(5);
  });
  it('tracks and clears mix-ups', () => {
    let m = {};
    const miss = { char: 'H', kind: 'typed' as const, ok: false, ms: 1, heardAs: 'S' };
    m = recordMixUps(recordMixUps(m, miss), miss);
    const save = { ...knowing(['H', 'S', 'E']), mixUps: m };
    expect(personalPairs(save)).toEqual([['H', 'S']]);
    expect(drillPairs(save, ['H', 'S', 'E'])).toEqual([['H', 'S']]);
    expect(buildMixUps(save, seeded(1)).exercises).toHaveLength(20);
    for (let i = 0; i < 10; i++) m = recordMixUps(m, { ...miss, ok: true, heardAs: null });
    expect(m).toEqual({});
  });
});

describe('streaks', () => {
  const s = { current: 6, longest: 6, lastDay: today, freezes: 0 };
  it('counts a day once and survives the clock going back', () => {
    expect(extendStreak(s, today).streak).toBe(s);
    expect(extendStreak(s, addDays(today, -2)).streak).toBe(s);
  });
  it('earns and spends freezes', () => {
    const week = extendStreak(s, addDays(today, 1)).streak;
    expect(week).toMatchObject({ current: 7, freezes: 1 });
    expect(extendStreak(week, addDays(today, 3))).toMatchObject({
      freezesUsed: 1,
      streak: { current: 8, freezes: 0 },
    });
    expect(extendStreak(week, addDays(today, 4)).streak).toMatchObject({
      current: 1,
      longest: 7,
      freezes: 1,
    });
    expect(visibleStreak(week, addDays(today, 3))).toBe(7);
    expect(visibleStreak(week, addDays(today, 4))).toBe(0);
  });
  it('handles clock changes and month ends', () => {
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('milestones', () => {
  it('are awarded once', () => {
    const first = award(newSave(now), ['word'], now);
    expect(first.earned.map((m) => m.id)).toEqual(['first-word']);
    expect(award(first.save, ['word'], now).earned).toEqual([]);
  });
});

it('finds texts to copy even with two letters', () => {
  const texts = copyTexts(['E', 'T'], ['E', 'T'], 1, 5, seeded(1));
  expect(texts.length).toBeGreaterThanOrEqual(5);
  expect(texts.join('')).toMatch(/^[ET]+$/);
});
