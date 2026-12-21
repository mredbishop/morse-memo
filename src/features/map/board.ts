import { lessonsIn, type LessonDefinition } from '../../content/lessons';
import { UNITS, type Unit } from '../../content/units';

export type Square =
  | { kind: 'start' }
  | { kind: 'unit'; unit: Unit }
  | { kind: 'lesson'; lesson: LessonDefinition }
  | { kind: 'finish' };

/** 56 squares, which fills 4 columns on a phone and 7 on wider screens exactly. */
export const SQUARES: Square[] = [
  { kind: 'start' },
  ...UNITS.flatMap((unit): Square[] => [
    { kind: 'unit', unit },
    ...lessonsIn(unit.id).map((lesson): Square => ({ kind: 'lesson', lesson })),
  ]),
  { kind: 'finish' },
];

export const lessonSquare = (id: string | null | undefined) =>
  SQUARES.findIndex((s) => s.kind === 'lesson' && s.lesson.id === id);
export const unitSquare = (id: number) => SQUARES.findIndex((s) => s.kind === 'unit' && s.unit.id === id);

/** Column and row of a square, counting rows up from the bottom and turning at each end. */
export function place(index: number, columns: number) {
  const row = Math.floor(index / columns);
  const along = index % columns;
  return { row, col: row % 2 === 0 ? along : columns - 1 - along };
}
