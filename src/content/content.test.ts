import { describe, expect, it } from 'vitest';
import { tokenize, unsupportedIn } from '../morse/code';
import { seeded } from '../learning/random';
import { numberPhrase, radioCall } from './generate';
import { LESSONS, lessonsIn } from './lessons';
import { phrases, STORIES } from './stories';
import { charactersIn, charactersUpTo, UNITS } from './units';
import { WORDS } from './words';

const stray = (text: string, unit: number) => [
  ...new Set([
    ...tokenize(text).filter((c) => c !== ' ' && !charactersUpTo(unit).includes(c)),
    ...unsupportedIn(text),
  ]),
];

describe('content', () => {
  it('has 46 lessons with unique ids', () => {
    expect(LESSONS).toHaveLength(46);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(46);
    expect(UNITS.map((u) => lessonsIn(u.id).length)).toEqual([5, 5, 5, 5, 5, 6, 8, 7]);
  });
  it('teaches 26 letters, 10 digits and 7 signs once each', () => {
    const all = UNITS.flatMap(charactersIn);
    expect(all).toHaveLength(43);
    expect(new Set(all).size).toBe(43);
  });
  it.each(UNITS.map((u) => u.id))('unit %i only uses characters taught so far', (id) => {
    const texts = [
      ...(WORDS[id] ?? []),
      ...(STORIES[id] ?? []).map((s) => s.text),
      UNITS[id - 1]?.finale ?? '',
    ];
    expect(texts.filter((t) => stray(t, id).length > 0)).toEqual([]);
    expect((STORIES[id] ?? []).length).toBe(2);
  });
  it('has enough distinct words', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const words = WORDS[id] ?? [];
      expect(new Set(words).size).toBe(words.length);
      expect(words.length, `unit ${id}`).toBeGreaterThanOrEqual(id === 1 ? 15 : 40);
    }
  });
  it('generates numbers and radio calls from known characters', () => {
    const random = seeded(3);
    for (const digits of ['12', '1234', '1234567890']) {
      const known = [...charactersUpTo(6), ...digits];
      for (let i = 0; i < 100; i++)
        expect([...numberPhrase(known, random)].every((c) => c === ' ' || known.includes(c))).toBe(true);
    }
    for (let i = 0; i < 50; i++) expect(radioCall(random).lines.flatMap((l) => stray(l, 7))).toEqual([]);
  });
  it('splits stories without losing words', () => {
    const text = STORIES[8]?.[0]?.text ?? '';
    expect(phrases(text).join(' ')).toBe(text);
  });
});
