import { charactersUpTo } from '../content/units';
import type { SaveData } from '../store/schema';
import { UNITS } from '../content/units';
import { isSolid } from './mastery';

export interface Milestone {
  id: string;
  title: string;
  detail: string;
}

export const MILESTONES: Milestone[] = [
  { id: 'first-character', title: 'First light', detail: 'Recognise your first character' },
  { id: 'first-word', title: 'First word', detail: 'Decode a whole word' },
  { id: 'first-sentence', title: 'First message', detail: 'Finish a story' },
  { id: 'first-send', title: 'Steady hand', detail: 'Send a character with good timing' },
  ...UNITS.map((u) => ({
    id: `unit-${u.id}`,
    title: `${u.name} lit`,
    detail: `Pass the unit ${u.id} checkpoint`,
  })),
  { id: 'wpm-5', title: '5 words per minute', detail: 'Copy 25 characters in Word stream at 5 WPM' },
  { id: 'wpm-10', title: '10 words per minute', detail: 'Copy 25 characters in Word stream at 10 WPM' },
  { id: 'streak-7', title: 'One week afloat', detail: 'Reach a 7-day streak' },
  { id: 'streak-30', title: 'Old salt', detail: 'Reach a 30-day streak' },
  { id: 'radio', title: 'On the air', detail: 'Copy a whole radio contact' },
  { id: 'alphabet', title: 'The whole alphabet', detail: 'Make all 26 letters solid' },
];

export type MilestoneEvent = 'word' | 'story' | 'good-send' | 'radio';

/** Adds anything newly earned and says what it was. */
export function award(
  save: SaveData,
  events: MilestoneEvent[],
  now: Date,
): { save: SaveData; earned: Milestone[] } {
  const letters = charactersUpTo(6);
  const reached: Record<string, boolean> = {
    'first-character': Object.values(save.characters).some((c) => c.listen.correct > 0),
    'first-word': events.includes('word'),
    'first-sentence': events.includes('story'),
    'first-send': events.includes('good-send'),
    'wpm-5': save.bests.wpm >= 5,
    'wpm-10': save.bests.wpm >= 10,
    'streak-7': save.streak.longest >= 7,
    'streak-30': save.streak.longest >= 30,
    radio: events.includes('radio'),
    alphabet: letters.every((ch) => isSolid(save.characters[ch], save.settings.relaxedTiming)),
  };
  for (const u of save.course.passed) reached[`unit-${u}`] = true;
  const earned = MILESTONES.filter((m) => reached[m.id] && !save.milestones[m.id]);
  if (earned.length === 0) return { save, earned };
  const milestones = { ...save.milestones };
  for (const m of earned) milestones[m.id] = now.toISOString();
  return { save: { ...save, milestones }, earned };
}
