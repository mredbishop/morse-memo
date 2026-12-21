import { between, pick, type Random } from '../learning/random';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const PLACES = ['CARDIFF', 'OBAN', 'WHITBY', 'DOVER', 'CROMER', 'FALMOUTH', 'BRIXHAM', 'TENBY'];
const NAMES = ['MAY', 'ALF', 'ROSE', 'TOM', 'IVY', 'KIT', 'NELL', 'SAM'];

const uses = (text: string, known: string[]) =>
  [...text].every((c) => c === ' ' || known.includes(c));

/** A time, date (day first) or price using only known digits. */
export function numberPhrase(known: string[], random: Random): string {
  const two = (n: number) => String(n).padStart(2, '0');
  for (let i = 0; i < 60; i++) {
    const text = pick(
      [
        () => two(between(0, 23, random)) + two(between(0, 59, random)),
        () => `${between(1, 28, random)} ${pick(MONTHS, random)}`,
        () => `${between(1, 99, random)} POUNDS`,
        () => `${between(2, 99, random)} MILES`,
      ],
      random,
    )();
    if (uses(text, known)) return text;
  }
  const digits = known.filter((c) => /\d/.test(c));
  return digits.length ? pick(digits, random) + pick(digits, random) : 'TIDE';
}

/** Short groups of known characters, for when few real words exist yet. */
export const letterGroup = (known: string[], random: Random, length = 2) =>
  Array.from({ length }, () => pick(known, random)).join('');

/** Fictional call sign: the digit and Q-prefix keep it clear of real UK calls. */
export const callSign = (random: Random) =>
  `QQ${between(1, 9, random)}${pick([...'ABCDEFGHJKLMNPRSTUVWXYZ'], random)}${pick([...'ABCDEFGHJKLMNPRSTUVWXYZ'], random)}`;

export interface RadioCall {
  call: string;
  name: string;
  place: string;
  lines: string[];
}

export function radioCall(random: Random): RadioCall {
  const call = callSign(random);
  const name = pick(NAMES, random);
  const place = pick(PLACES, random);
  return { call, name, place, lines: [`CQ DE ${call} K`, `NAME ${name}`, `QTH ${place}`] };
}
