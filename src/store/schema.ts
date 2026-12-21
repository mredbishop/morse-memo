import * as z from 'zod';
import { isSupported } from '../morse/code';
import { TUNING } from '../learning/tuning';

// The strict content security policy forbids the generated code Zod uses by default.
z.config({ jitless: true });

export const SAVE_VERSION = 1;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const stamp = z.string().max(40);
const count = z.number().int().min(0).max(1e9);
const character = z.string().max(4).refine(isSupported);

const recent = z.object({
  total: count,
  correct: count,
  recent: z
    .array(
      z.object({
        ok: z.boolean(),
        ms: z.number().min(0).max(60_000).nullable(),
        kind: z.enum(['choice', 'typed', 'sent']),
        slow: z.boolean().optional(),
      }),
    )
    .max(TUNING.historyLength),
});

export const saveSchema = z.object({
  version: z.literal(SAVE_VERSION),
  createdAt: stamp,
  lastBackupAt: stamp.nullable(),
  backupNudgeAt: stamp.nullable(),
  profile: z.object({
    name: z.string().max(40),
    dailyGoalXp: z.union([z.literal(20), z.literal(40), z.literal(60)]),
    onboarded: z.boolean(),
  }),
  settings: z.object({
    theme: z.enum(['night', 'day', 'system']),
    toneHz: z.number().min(400).max(900),
    volume: z.number().min(0).max(1),
    effectsVolume: z.number().min(0).max(1),
    signalMode: z.enum(['sound', 'sound+flash', 'flash']),
    vibration: z.boolean(),
    motion: z.enum(['system', 'reduced']),
    relaxedTiming: z.boolean(),
    /** Defaulted, so progress saved before this setting existed still loads. */
    autoGaps: z.boolean().default(true),
  }),
  course: z.object({
    unlockedUnit: z.number().int().min(1).max(8),
    /** Units passed by checkpoint or test-out. */
    passed: z.array(z.number().int().min(1).max(8)).max(8),
    lessons: z.record(
      z.string().max(40),
      z.object({
        completions: count,
        bestAccuracy: z.number().min(0).max(1),
        lastAt: stamp,
        day,
        dayCount: count,
      }),
    ),
  }),
  characters: z.record(
    character,
    z.object({
      introducedAt: stamp,
      listen: recent,
      send: recent,
      review: z.object({ step: z.number().int().min(0).max(3), dueOn: day }),
    }),
  ),
  mixUps: z.record(
    z.string().max(12),
    z.object({ recent: z.array(z.boolean()).max(TUNING.mixUpWindow), streak: count }),
  ),
  difficulty: z.object({
    overallWpm: z.number().min(5).max(20),
    staticLevel: z.number().int().min(0).max(3),
    climbs: count,
    recent: z.array(z.number().min(0).max(1)).max(TUNING.adaptWindow),
  }),
  sending: z.object({ dotMs: z.number().min(TUNING.send.minDotMs).max(TUNING.send.maxDotMs) }),
  xp: z.object({ total: count, byDay: z.record(day, count) }),
  speedByDay: z.record(day, z.number().min(0).max(60)),
  streak: z.object({
    current: count,
    longest: count,
    lastDay: day.nullable(),
    freezes: z.number().int().min(0).max(TUNING.maxFreezes),
  }),
  milestones: z.record(z.string().max(40), stamp),
  bests: z.object({ speedRun: count, wpm: z.number().min(0).max(60) }),
});

export type SaveData = z.infer<typeof saveSchema>;
export type CharacterRecord = SaveData['characters'][string];
export type RecentResults = CharacterRecord['listen'];
export type Settings = SaveData['settings'];

export const emptyResults = (): RecentResults => ({ total: 0, correct: 0, recent: [] });

export function newSave(now: Date): SaveData {
  return {
    version: SAVE_VERSION,
    createdAt: now.toISOString(),
    lastBackupAt: null,
    backupNudgeAt: null,
    profile: { name: '', dailyGoalXp: 40, onboarded: false },
    settings: {
      theme: 'night',
      toneHz: 600,
      volume: 0.7,
      effectsVolume: 0.4,
      signalMode: 'sound',
      vibration: false,
      motion: 'system',
      relaxedTiming: false,
      autoGaps: true,
    },
    course: { unlockedUnit: 1, passed: [], lessons: {} },
    characters: {},
    mixUps: {},
    difficulty: { overallWpm: 5, staticLevel: 0, climbs: 0, recent: [] },
    sending: { dotMs: TUNING.send.startDotMs },
    xp: { total: 0, byDay: {} },
    speedByDay: {},
    streak: { current: 0, longest: 0, lastDay: null, freezes: 0 },
    milestones: {},
    bests: { speedRun: 0, wpm: 0 },
  };
}
