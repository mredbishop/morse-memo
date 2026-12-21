/** Every adjustable number in the course lives here. */
export const TUNING = {
  characterWpm: 20,
  overallSpeeds: [5, 6, 7, 8, 10, 12, 15, 18, 20],

  solidAccuracy: 0.9,
  solidMinimum: 10,
  historyLength: 20,
  choiceMs: 1200,
  typedMs: 1600,
  discardMs: 10_000,

  checkpointAccuracy: 0.9,
  checkpointPrompts: 20,
  testOutPrompts: 24,
  tuneUpCharacters: 4,

  lesson: { recognise: 8, recall: 6, send: 4, combine: 5, maxSeconds: 300 },
  retryGap: [3, 5] as const,
  maxRetries: 2,

  reviewDays: [1, 3, 7, 14] as const,
  reviewSession: 20,

  mixUpWindow: 20,
  mixUpMisses: 2,
  mixUpClears: 10,

  adaptWindow: 12,
  adaptUp: 0.9,
  adaptDown: 0.75,
  staticFromUnit: 4,

  send: {
    startDotMs: 120,
    minDotMs: 50,
    maxDotMs: 300,
    dashThreshold: 2,
    idealDash: 3,
    goodDash: [2, 4.5] as const,
    characterGap: 3,
    adapt: 0.25,
  },

  xp: { due: 3, fresh: 2, solid: 1, wordMax: 10, bonus: 1, checkpoint: 25, fullRepeats: 2 },
  freezeEvery: 7,
  maxFreezes: 2,
  practiceSessionMs: 180_000,
  backupReminderDays: 14,
  milestonePassageLength: 25,
  maxMessageLength: 200,
};
