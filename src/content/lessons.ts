import type { LessonType } from '../learning/types';
import { labelOf } from '../morse/code';
import { UNITS } from './units';
import { SHORTHAND_LESSONS } from './words';

export interface LessonDefinition {
  id: string;
  unit: number;
  type: Extract<LessonType, 'pair' | 'words' | 'story' | 'checkpoint'>;
  title: string;
  newCharacters: string[];
  /** Shorthand taught here, if any. */
  shorthand?: string[];
}

export const LESSONS: LessonDefinition[] = UNITS.flatMap((unit) => {
  const id = (name: string) => `u${unit.id}-${name}`;
  const pairs: LessonDefinition[] = unit.groups.map((group, i) => ({
    id: id(`pair${i + 1}`),
    unit: unit.id,
    type: 'pair',
    title: group.map(labelOf).join('  '),
    newCharacters: group,
  }));
  const middle: LessonDefinition[] =
    unit.id === 8
      ? SHORTHAND_LESSONS.map((shorthand, i) => ({
          id: id(`shorthand${i + 1}`),
          unit: 8,
          type: 'words',
          title: `Radio shorthand ${i + 1}`,
          newCharacters: [],
          shorthand,
        }))
      : [
          {
            id: id('words'),
            unit: unit.id,
            type: 'words',
            title: unit.id === 7 ? 'Mixed numbers' : 'Words',
            newCharacters: [],
          },
        ];
  return [
    ...pairs,
    ...middle,
    {
      id: id('story'),
      unit: unit.id,
      type: 'story',
      title: unit.id === 8 ? 'Radio contact' : 'Story',
      newCharacters: [],
    },
    { id: id('checkpoint'), unit: unit.id, type: 'checkpoint', title: 'Checkpoint', newCharacters: [] },
  ];
});

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const lessonsIn = (unit: number) => LESSONS.filter((l) => l.unit === unit);
