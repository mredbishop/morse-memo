/** Internal data only: learners never see this notation. */
const CODE: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  '/': '-..-.',
  '=': '-...-',
  '<AR>': '.-.-.',
  '<SK>': '...-.-',
};

export const ALL_CHARACTERS = Object.keys(CODE);

const REVERSE = new Map(Object.entries(CODE).map(([ch, pattern]) => [pattern, ch]));

export const isSupported = (ch: string) => Object.hasOwn(CODE, ch);

export function patternOf(ch: string): string {
  const pattern = isSupported(ch) ? CODE[ch] : undefined;
  if (!pattern) throw new Error(`No Morse code for "${ch}"`);
  return pattern;
}

export const characterFor = (pattern: string): string | null => REVERSE.get(pattern) ?? null;

/** Says a pattern aloud. A final dot is "dit", any other dot is "di". */
export function soundOf(pattern: string): string {
  const marks = [...pattern];
  return marks.map((m, i) => (m === '-' ? 'dah' : i === marks.length - 1 ? 'dit' : 'di')).join('-');
}

/** "di-dah" for A. */
export const soundWord = (ch: string) => soundOf(patternOf(ch));

/** Splits text into characters, keeping <AR> and <SK> whole. Spaces are kept as ' '. */
export function tokenize(text: string): string[] {
  const tokens =
    text
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .match(/<AR>|<SK>|[\s\S]/g) ?? [];
  return tokens.filter((t) => t === ' ' || isSupported(t));
}

/** Characters in `text` that can't be sent. */
export function unsupportedIn(text: string): string[] {
  const tokens = text.toUpperCase().match(/<AR>|<SK>|[\s\S]/gu) ?? [];
  return [...new Set(tokens.filter((t) => !/\s/.test(t) && !isSupported(t)))];
}

const LABELS: Record<string, string> = {
  '<AR>': 'AR',
  '<SK>': 'SK',
};
export const labelOf = (ch: string) => LABELS[ch] ?? ch;

const NAMES: Record<string, string> = {
  '.': 'full stop',
  ',': 'comma',
  '?': 'question mark',
  '/': 'slash',
  '=': 'break (equals)',
  '<AR>': 'end of message',
  '<SK>': 'end of contact',
};
export const nameOf = (ch: string) => NAMES[ch] ?? ch;
