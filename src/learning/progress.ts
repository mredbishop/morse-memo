import { lessonsIn } from '../content/lessons';
import { charactersUpTo, UNITS } from '../content/units';
import { emptyResults, type RecentResults, type SaveData } from '../store/schema';
import { addDays, localDay } from './dates';
import { adapt } from './difficulty';
import { isFast, isSolid } from './mastery';
import { recordMixUps } from './mixups';
import { firstReview, isDue, reschedule } from './review';
import { extendStreak } from './streak';
import { TUNING } from './tuning';
import type { CharacterAnswer, LessonPlan, Outcome } from './types';

function push(r: RecentResults, a: CharacterAnswer): RecentResults {
  return {
    total: r.total + 1,
    correct: r.correct + (a.ok ? 1 : 0),
    recent: [...r.recent, { ok: a.ok, ms: a.ms, kind: a.kind, ...(a.replayed ? { slow: true } : {}) }].slice(
      -TUNING.historyLength,
    ),
  };
}

export function introduce(save: SaveData, char: string, now: Date): SaveData {
  if (save.characters[char]) return save;
  return {
    ...save,
    characters: {
      ...save.characters,
      [char]: {
        introducedAt: now.toISOString(),
        listen: emptyResults(),
        send: emptyResults(),
        review: firstReview(localDay(now)),
      },
    },
  };
}

export function addXp(save: SaveData, amount: number, now: Date): SaveData {
  if (amount <= 0) return save;
  const today = localDay(now);
  const oldest = addDays(today, -365);
  const byDay = Object.fromEntries(Object.entries(save.xp.byDay).filter(([d]) => d >= oldest));
  byDay[today] = (byDay[today] ?? 0) + amount;
  return { ...save, xp: { total: save.xp.total + amount, byDay } };
}

export interface RecordOptions {
  now: Date;
  /** Characters already answered this session; only first answers move reviews. */
  answered: ReadonlySet<string>;
  /** Third repeat of a lesson in a day: only due characters earn XP. */
  onlyDueXp?: boolean;
  /** Whether this outcome should tune the speed. */
  adaptive?: boolean;
}

/** Applies one exercise's results to the save. */
export function recordOutcome(
  save: SaveData,
  outcome: Outcome,
  { now, answered, onlyDueXp, adaptive }: RecordOptions,
): { save: SaveData; xp: number } {
  const today = localDay(now);
  let next = save;
  let xp = 0;
  const seen = new Set(answered);
  const isCopy = outcome.exercise.kind === 'copy';

  for (const a of outcome.answers) {
    const record = next.characters[a.char];
    if (!record) continue;
    const listening = a.kind !== 'sent';
    const due = listening && !seen.has(a.char) && isDue(record.review, today);
    if (a.ok) {
      if (due) xp += TUNING.xp.due;
      else if (!isCopy && !onlyDueXp) {
        xp += isSolid(record, save.settings.relaxedTiming) ? TUNING.xp.solid : TUNING.xp.fresh;
        if (isFast(a) && listening) xp += TUNING.xp.bonus;
      }
    }
    const fast = isCopy || save.settings.relaxedTiming || isFast(a);
    const updated = listening
      ? {
          ...record,
          listen: push(record.listen, a),
          review: seen.has(a.char) ? record.review : reschedule(record.review, today, a.ok, fast),
        }
      : { ...record, send: push(record.send, a) };
    if (listening) seen.add(a.char);
    next = {
      ...next,
      characters: { ...next.characters, [a.char]: updated },
      mixUps: recordMixUps(next.mixUps, a),
    };
  }

  if (isCopy && !onlyDueXp) {
    xp += Math.min(TUNING.xp.wordMax, outcome.answers.filter((a) => a.ok).length);
  }
  if (outcome.goodTiming && !onlyDueXp) xp += TUNING.xp.bonus;
  if (adaptive && isCopy && save.settings.autoGaps) {
    next = { ...next, difficulty: adapt(next.difficulty, outcome.accuracy, next.course.unlockedUnit) };
  }
  return { save: addXp(next, xp, now), xp };
}

/** Marks today as active: extends the streak and logs the current speed. */
export function markActive(save: SaveData, now: Date): { save: SaveData; freezesUsed: number } {
  const today = localDay(now);
  const { streak, freezesUsed } = extendStreak(save.streak, today);
  const oldest = addDays(today, -365);
  const speedByDay = Object.fromEntries(Object.entries(save.speedByDay).filter(([d]) => d >= oldest));
  speedByDay[today] = save.difficulty.overallWpm;
  return { save: { ...save, streak, speedByDay }, freezesUsed };
}

export function lessonsToday(save: SaveData, id: string, now: Date): number {
  const l = save.course.lessons[id];
  return l && l.day === localDay(now) ? l.dayCount : 0;
}

export interface Completion {
  save: SaveData;
  freezesUsed: number;
  bonusXp: number;
  unlockedUnit: number | null;
  passedUnit: number | null;
}

const last = UNITS.length;

export function completeLesson(
  save: SaveData,
  plan: LessonPlan,
  accuracy: number,
  passed: boolean,
  now: Date,
): Completion {
  const active = markActive(save, now);
  let next = active.save;
  const today = localDay(now);
  const old = next.course.lessons[plan.id];
  let { unlockedUnit } = next.course;
  let units = next.course.passed;
  let bonusXp = 0;
  let passedUnit: number | null = null;

  if (passed && plan.type === 'checkpoint' && !units.includes(plan.unit)) {
    units = [...units, plan.unit];
    passedUnit = plan.unit;
    bonusXp = TUNING.xp.checkpoint;
    unlockedUnit = Math.max(unlockedUnit, Math.min(last, plan.unit + 1));
  }
  if (passed && plan.type === 'testout') {
    for (const ch of charactersUpTo(plan.unit)) next = introduce(next, ch, now);
    units = [...new Set([...units, ...UNITS.filter((u) => u.id <= plan.unit).map((u) => u.id)])];
    passedUnit = plan.unit;
    unlockedUnit = Math.max(unlockedUnit, Math.min(last, plan.unit + 1));
  }

  const counts = plan.type === 'checkpoint' ? passed : plan.type !== 'testout';
  const lessons = { ...next.course.lessons };
  if (counts) {
    lessons[plan.id] = {
      completions: (old?.completions ?? 0) + 1,
      bestAccuracy: Math.max(old?.bestAccuracy ?? 0, accuracy),
      lastAt: now.toISOString(),
      day: today,
      dayCount: old?.day === today ? old.dayCount + 1 : 1,
    };
  }
  const opened = unlockedUnit > next.course.unlockedUnit ? unlockedUnit : null;
  next = { ...next, course: { unlockedUnit, passed: units, lessons } };
  return {
    save: addXp(next, bonusXp, now),
    freezesUsed: active.freezesUsed,
    bonusXp,
    unlockedUnit: opened,
    passedUnit,
  };
}

/** A lesson opens when its unit is open and the lesson before it is done. */
export function isLessonOpen(save: SaveData, id: string): boolean {
  const unit = Number(/^u(\d)-/.exec(id)?.[1]);
  if (!unit || unit > save.course.unlockedUnit) return false;
  if (save.course.passed.includes(unit)) return true;
  const lessons = lessonsIn(unit);
  const i = lessons.findIndex((l) => l.id === id);
  if (i < 0) return false;
  const before = lessons[i - 1];
  return !before || !!save.course.lessons[before.id];
}

/** The next lesson to take, or null when the course is finished. */
export function nextLesson(save: SaveData): string | null {
  for (const unit of UNITS) {
    if (save.course.passed.includes(unit.id)) continue;
    const todo = lessonsIn(unit.id).find((l) => !save.course.lessons[l.id]);
    if (todo) return todo.id;
  }
  return null;
}
