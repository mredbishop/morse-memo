export type AnswerKind = 'choice' | 'typed' | 'sent';

export type Exercise =
  | { kind: 'introduce'; char: string }
  | { kind: 'recognise'; char: string; choices: string[] }
  | { kind: 'recall'; char: string }
  | { kind: 'send'; char: string }
  | { kind: 'copy'; text: string; story?: boolean; hint?: string };

export type LessonType =
  'pair' | 'words' | 'story' | 'checkpoint' | 'tuneup' | 'testout' | 'review' | 'mixups';

export interface LessonPlan {
  id: string;
  type: LessonType;
  title: string;
  unit: number;
  newCharacters: string[];
  exercises: Exercise[];
}

/** One graded character. */
export interface CharacterAnswer {
  char: string;
  kind: AnswerKind;
  ok: boolean;
  /** Response time, or null when it shouldn't be judged on speed. */
  ms: number | null;
  /** What the learner answered, when it was a different character. */
  heardAs: string | null;
  /** A replayed prompt can't count as fast. */
  replayed?: boolean;
}

/** Everything that came from answering one exercise. */
export interface Outcome {
  exercise: Exercise;
  answers: CharacterAnswer[];
  ok: boolean;
  /** 0 to 1. */
  accuracy: number;
  given: string[];
  goodTiming?: boolean;
}
