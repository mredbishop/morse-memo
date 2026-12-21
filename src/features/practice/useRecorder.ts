import { useRef } from 'react';
import { recordOutcome } from '../../learning/progress';
import type { Outcome } from '../../learning/types';
import { useStore } from '../../store/useStore';

/** Saves practice answers, with only first answers moving the review schedule. */
export function useRecorder(adaptive: boolean) {
  const seen = useRef(new Set<string>());
  return (outcome: Outcome) => {
    useStore
      .getState()
      .update((s) => recordOutcome(s, outcome, { now: new Date(), answered: seen.current, adaptive }).save);
    for (const a of outcome.answers) if (a.kind !== 'sent') seen.current.add(a.char);
  };
}
