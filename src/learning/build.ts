import { letterGroup, numberPhrase } from '../content/generate';
import type { LessonDefinition } from '../content/lessons';
import { phrases, STORIES } from '../content/stories';
import { charactersIn, charactersUpTo, unitById, UNITS } from '../content/units';
import { SHORTHAND, WORDS } from '../content/words';
import { tokenize } from '../morse/code';
import type { SaveData } from '../store/schema';
import { knownCharacters, weakest } from './mastery';
import { drillPairs, partnersOf } from './mixups';
import { pick, shuffle, type Random } from './random';
import { dueCharacters } from './review';
import { TUNING } from './tuning';
import type { Exercise, LessonPlan } from './types';

const SECONDS = { introduce: 14, recognise: 5, recall: 5, send: 7 } as const;

const secondsFor = (e: Exercise) => (e.kind === 'copy' ? 5 + tokenize(e.text).length * 2.6 : SECONDS[e.kind]);

/** Drops the last trimmable prompts until the lesson fits its time budget. */
function fit(exercises: Exercise[]): Exercise[] {
  const out = [...exercises];
  let total = out.reduce((t, e) => t + secondsFor(e), 0);
  while (total > TUNING.lesson.maxSeconds) {
    const i = out.findLastIndex((e) => e.kind === 'copy' && !e.story);
    if (i < 0) break;
    total -= secondsFor(out[i] as Exercise);
    out.splice(i, 1);
  }
  return out;
}

export const sameExercise = (a: Exercise | undefined, b: Exercise | undefined) =>
  !!a &&
  !!b &&
  a.kind === b.kind &&
  ('char' in a && 'char' in b ? a.char === b.char : 'text' in a && 'text' in b && a.text === b.text);

/** Swaps items so the same prompt never comes up twice in a row. */
export function spread(exercises: Exercise[]): Exercise[] {
  const out = [...exercises];
  for (let i = 1; i < out.length; i++) {
    if (!sameExercise(out[i - 1], out[i])) continue;
    const j = out.findIndex(
      (e, k) => k > i && !sameExercise(e, out[i - 1]) && !sameExercise(out[i], out[k + 1]),
    );
    if (j > 0) {
      [out[i], out[j]] = [out[j] as Exercise, out[i] as Exercise];
      continue;
    }
    // Nothing suitable later on, so slip it in earlier, after all introductions.
    const from = out.findLastIndex((e) => e.kind === 'introduce') + 2;
    const slot = out.findIndex(
      (e, k) => k >= from && k < i && !sameExercise(e, out[i]) && !sameExercise(out[k - 1], out[i]),
    );
    if (slot > 0) out.splice(slot, 0, ...out.splice(i, 1));
  }
  return out;
}

export function choicesFor(
  char: string,
  known: string[],
  size: number,
  random: Random,
  prefer: string[] = [],
): string[] {
  const others = known.filter((c) => c !== char);
  const wanted = shuffle(
    prefer.filter((c) => others.includes(c)),
    random,
  );
  const rest = shuffle(
    others.filter((c) => !wanted.includes(c)),
    random,
  );
  return shuffle([char, ...[...wanted, ...rest].slice(0, size - 1)], random);
}

/** Cycles through items in shuffled rounds, for an even spread. */
function rounds<T>(items: T[], n: number, random: Random): T[] {
  const out: T[] = [];
  while (items.length && out.length < n) out.push(...shuffle(items, random));
  return out.slice(0, n);
}

/** n texts to decode, preferring those with the characters being learned. */
export function copyTexts(
  known: string[],
  focus: string[],
  unit: number,
  n: number,
  random: Random,
): string[] {
  if (focus.some((c) => /\d/.test(c))) {
    const out = new Set<string>();
    for (let i = 0; i < 80 && out.size < n; i++) out.add(numberPhrase(known, random));
    return [...out];
  }
  const fits = (w: string) => tokenize(w).every((c) => known.includes(c));
  const all = [...new Set(UNITS.filter((u) => u.id <= unit).flatMap((u) => WORDS[u.id] ?? []))].filter(fits);
  const fresh = all.filter((w) => tokenize(w).some((c) => focus.includes(c)));
  const old = all.filter((w) => !fresh.includes(w));
  const out = [...shuffle(fresh, random), ...shuffle(old, random)].slice(0, n);
  const pool = focus.length ? [...focus, ...known.slice(-4)] : known;
  for (let i = 0; i < 60 && out.length < n; i++) {
    const group = letterGroup(pool, random, 2 + (i % 2));
    if (!out.includes(group)) out.push(group);
  }
  return out;
}

const copies = (texts: string[]): Exercise[] =>
  texts.map((text) => ({ kind: 'copy', text, ...(SHORTHAND[text] ? { hint: SHORTHAND[text] } : {}) }));

const storyParts = (text: string): Exercise[] =>
  phrases(text).map((part) => ({ kind: 'copy', text: part, story: true }));

function pairLesson(def: LessonDefinition, save: SaveData, random: Random): Exercise[] {
  const fresh = def.newCharacters;
  const old = knownCharacters(save).filter((c) => !fresh.includes(c));
  const known = [...old, ...fresh];
  const { recognise, recall, send, combine } = TUNING.lesson;

  const intro: Exercise[] = [];
  fresh.forEach((char, i) => {
    intro.push({ kind: 'introduce', char });
    const met = [...old, ...fresh.slice(0, i + 1)];
    if (met.length > 1) {
      intro.push({ kind: 'recognise', char, choices: choicesFor(char, met, 2, random) });
    }
  });

  const targets = [...rounds(fresh, recognise - 2, random), ...rounds(old, 2, random)];
  const early = targets.map((char, i): Exercise => {
    const size = i >= 3 && known.length >= 4 ? 4 : 2;
    const prefer = i >= 5 ? partnersOf(save, char, known) : [];
    return { kind: 'recognise', char, choices: choicesFor(char, known, size, random, prefer) };
  });

  const typed = rounds([...fresh, ...fresh, ...weakest(save, old, 2)], recall, random);
  const tapped = rounds(fresh, send, random);
  const mixed = shuffle<Exercise>(
    [
      ...typed.map((char): Exercise => ({ kind: 'recall', char })),
      ...tapped.map((char): Exercise => ({ kind: 'send', char })),
    ],
    random,
  );
  return [...intro, ...early, ...mixed, ...copies(copyTexts(known, fresh, def.unit, combine, random))];
}

function warmUp(save: SaveData, unit: number, n: number, random: Random): Exercise[] {
  const chars = charactersIn(unitById(unit) ?? (UNITS[0] as (typeof UNITS)[0]));
  return rounds(weakest(save, chars, n), n, random).map((char) => ({ kind: 'recall', char }));
}

function wordLesson(def: LessonDefinition, save: SaveData, random: Random): Exercise[] {
  const known = charactersUpTo(def.unit);
  const focus = charactersIn(unitById(def.unit) as (typeof UNITS)[0]);
  const sends = rounds(
    focus.filter((c) => c.length === 1),
    3,
    random,
  ).map((char): Exercise => ({ kind: 'send', char }));
  if (def.shorthand) {
    const twice = [...def.shorthand, ...shuffle(def.shorthand, random)];
    return [...warmUp(save, def.unit, 4, random), ...copies(twice), ...sends];
  }
  const texts = copyTexts(known, focus, def.unit, 10, random);
  return [
    ...warmUp(save, def.unit, 4, random),
    ...copies(texts.slice(0, 5)),
    ...sends,
    ...copies(texts.slice(5)),
  ];
}

/** Typed prompts covering `must` evenly, topped up from `known`. */
function exam(must: string[], known: string[], n: number, random: Random): Exercise[] {
  const chars = [
    ...shuffle(must, random),
    ...rounds(must, Math.floor(n / 2), random),
    ...rounds(known, n, random),
  ];
  return shuffle(chars.slice(0, Math.max(n, must.length)), random).map((char) => ({ kind: 'recall', char }));
}

export function buildLesson(def: LessonDefinition, save: SaveData, random: Random): LessonPlan {
  const unit = unitById(def.unit) as (typeof UNITS)[0];
  const known = charactersUpTo(def.unit);
  let title = def.title;
  let exercises: Exercise[];
  if (def.type === 'pair') exercises = pairLesson(def, save, random);
  else if (def.type === 'words') exercises = wordLesson(def, save, random);
  else if (def.type === 'story') {
    const stories = STORIES[def.unit] ?? [];
    const story = stories[(save.course.lessons[def.id]?.completions ?? 0) % stories.length];
    title = story?.title ?? title;
    exercises = [...warmUp(save, def.unit, 4, random), ...storyParts(story?.text ?? unit.finale)];
  } else {
    exercises = [
      ...exam(charactersIn(unit), known, TUNING.checkpointPrompts, random),
      ...storyParts(unit.finale),
    ];
  }
  return {
    id: def.id,
    type: def.type,
    title,
    unit: def.unit,
    newCharacters: def.newCharacters,
    exercises: spread(fit(exercises)),
  };
}

export function buildTuneUp(unit: number, save: SaveData, random: Random): LessonPlan {
  const known = charactersUpTo(unit);
  const weak = weakest(save, known, TUNING.tuneUpCharacters);
  const exercises: Exercise[] = [
    ...rounds(weak, 6, random).map((char): Exercise => ({
      kind: 'recognise',
      char,
      choices: choicesFor(char, known, 4, random, partnersOf(save, char, known)),
    })),
    ...rounds(weak, 8, random).map((char): Exercise => ({ kind: 'recall', char })),
    ...rounds(weak, 3, random).map((char): Exercise => ({ kind: 'send', char })),
  ];
  return {
    id: `u${unit}-tuneup`,
    type: 'tuneup',
    title: 'Tune-up',
    unit,
    newCharacters: [],
    exercises: spread(exercises),
  };
}

/** Passing opens `unit`. It covers every character taught in it and before it. */
export function buildTestOut(unit: number, random: Random): LessonPlan {
  const known = charactersUpTo(unit);
  return {
    id: `testout-${unit}`,
    type: 'testout',
    title: 'Test out',
    unit,
    newCharacters: known,
    exercises: spread(exam(known, known, TUNING.testOutPrompts, random)),
  };
}

export function buildReview(save: SaveData, today: string, random: Random): LessonPlan {
  const known = knownCharacters(save);
  const due = dueCharacters(save, today).slice(0, TUNING.reviewSession);
  const unit = save.course.unlockedUnit;
  const words = copyTexts(
    known,
    due.filter((c) => !/\d/.test(c)),
    unit,
    4,
    random,
  );
  return {
    id: 'review',
    type: 'review',
    title: 'Daily review',
    unit,
    newCharacters: [],
    exercises: spread([
      ...due.map((char): Exercise => ({ kind: 'recall', char })),
      ...(known.length > 1 ? copies(words) : []),
    ]),
  };
}

export function buildMixUps(save: SaveData, random: Random): LessonPlan {
  const known = knownCharacters(save);
  let pairs = drillPairs(save, known).slice(0, 4);
  if (pairs.length === 0 && known.length >= 2) {
    const [a, b] = weakest(save, known, 2) as [string, string];
    pairs = [[a, b]];
  }
  const exercises = rounds(pairs, 20, random).map((pair): Exercise => ({
    kind: 'recognise',
    char: pick(pair, random),
    choices: [...pair],
  }));
  return {
    id: 'mixups',
    type: 'mixups',
    title: 'Mix-ups',
    unit: save.course.unlockedUnit,
    newCharacters: [],
    exercises,
  };
}
