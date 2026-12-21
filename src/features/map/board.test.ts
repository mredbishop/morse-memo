import { describe, expect, it } from 'vitest';
import { lessonSquare, place, SQUARES, unitSquare } from './board';

describe('board', () => {
  it.each([4, 7])('fills %i columns, with every step going to a neighbouring square', (columns) => {
    expect(SQUARES.length % columns).toBe(0);
    for (let i = 1; i < SQUARES.length; i++) {
      const a = place(i - 1, columns);
      const b = place(i, columns);
      expect(Math.abs(a.row - b.row) + Math.abs(a.col - b.col)).toBe(1);
    }
  });
  it('puts each unit just before its first lesson', () => {
    expect(unitSquare(1)).toBe(1);
    expect(lessonSquare('u1-pair1')).toBe(2);
    expect(lessonSquare('u8-checkpoint')).toBe(SQUARES.length - 2);
  });
});
