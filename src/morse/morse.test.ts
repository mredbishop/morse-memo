import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS, characterFor, patternOf, soundWord, tokenize, unsupportedIn } from './code';
import { gaps, timelineFor } from './timing';

describe('code table', () => {
  it('has unique patterns that round trip', () => {
    expect(new Set(ALL_CHARACTERS.map(patternOf)).size).toBe(43);
    for (const c of ALL_CHARACTERS) expect(characterFor(patternOf(c))).toBe(c);
  });
  it('writes sound words', () => {
    expect(['A', 'N', 'S', 'E', 'T'].map(soundWord)).toEqual([
      'di-dah',
      'dah-dit',
      'di-di-dit',
      'dit',
      'dah',
    ]);
  });
  it('keeps procedural signs whole', () => {
    expect(tokenize('73 <sk>')).toEqual(['7', '3', ' ', '<SK>']);
    expect(unsupportedIn('Hi é £ ok')).toEqual(['É', '£']);
  });
  it('is safe with object property names', () => expect(characterFor('constructor')).toBeNull());
});

describe('timing', () => {
  it.each([
    [5, 1.6, 3.74],
    [8, 0.89, 2.08],
    [10, 0.65, 1.53],
    [15, 0.34, 0.79],
    [20, 0.18, 0.42],
  ])('matches the reference gaps at %i WPM', (overallWpm, character, word) => {
    const g = gaps({ characterWpm: 20, overallWpm });
    expect(g.character).toBeCloseTo(character, 1);
    expect(Math.abs(g.word - word)).toBeLessThan(0.006);
  });
  it('sends PARIS plus its word gap in one twentieth of a minute at 20 WPM', () => {
    const speed = { characterWpm: 20, overallWpm: 20 };
    expect(timelineFor('PARIS', speed).duration + gaps(speed).word).toBeCloseTo(3);
  });
  it('and one fifth of a minute at 5 WPM overall', () => {
    const speed = { characterWpm: 20, overallWpm: 5 };
    expect(timelineFor('PARIS', speed).duration + gaps(speed).word).toBeCloseTo(12);
  });
  it('makes a dash three dots long', () => {
    const [a, b] = timelineFor('A', { characterWpm: 20, overallWpm: 5 }).tones;
    expect(a?.duration).toBeCloseTo(0.06);
    expect(b?.duration).toBeCloseTo(0.18);
    expect(b?.start).toBeCloseTo(0.12);
  });
});
