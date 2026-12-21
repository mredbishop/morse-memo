import { patternOf, tokenize } from './code';

export interface Speed {
  /** Speed of each character, in WPM. */
  characterWpm: number;
  /** Overall speed including the stretched gaps, in WPM. */
  overallWpm: number;
}

export interface Tone {
  /** Seconds from the start of the sequence. */
  start: number;
  duration: number;
}

export interface MorseTimeline {
  tones: Tone[];
  /** End of the last tone, in seconds. */
  duration: number;
}

export const unitSeconds = (wpm: number) => 1.2 / wpm;

export function gaps({ characterWpm: c, overallWpm }: Speed) {
  const s = Math.min(overallWpm, c);
  const total = (60 * c - 37.2 * s) / (s * c);
  return { character: (3 * total) / 19, word: (7 * total) / 19 };
}

export function timelineFor(text: string, speed: Speed): MorseTimeline {
  const unit = unitSeconds(speed.characterWpm);
  const gap = gaps(speed);
  const tones: Tone[] = [];
  let at = 0;
  let pending = 0;
  for (const token of tokenize(text)) {
    if (token === ' ') {
      pending = gap.word;
      continue;
    }
    at += pending;
    const marks = [...patternOf(token)];
    marks.forEach((mark, i) => {
      const duration = (mark === '-' ? 3 : 1) * unit;
      tones.push({ start: at, duration });
      at += duration + (i < marks.length - 1 ? unit : 0);
    });
    pending = gap.character;
  }
  return { tones, duration: at };
}
