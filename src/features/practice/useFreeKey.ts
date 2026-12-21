import { useCallback, useEffect, useRef, useState } from 'react';
import { characterFor } from '../../morse/code';
import { classify } from '../../learning/sending';
import { TUNING } from '../../learning/tuning';
import { useStore } from '../../store/useStore';

/** Turns free keying into text, using pauses to split characters and words. */
export function useFreeKey(maxLength = 60) {
  const [tokens, setTokens] = useState<string[]>([]);
  const presses = useRef<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const onRelease = useCallback(
    (held: number) => {
      clearTimers();
      presses.current.push(held);
      const dot = useStore.getState().save.sending.dotMs;
      timers.current = [
        setTimeout(() => {
          const char = characterFor(classify(presses.current, dot)) ?? '�';
          presses.current = [];
          setTokens((t) => (t.length < maxLength ? [...t, char] : t));
        }, dot * TUNING.send.characterGap),
        setTimeout(
          () => setTokens((t) => (t.length && t.at(-1) !== ' ' && t.length < maxLength ? [...t, ' '] : t)),
          dot * 9,
        ),
      ];
    },
    [maxLength],
  );

  const reset = () => {
    clearTimers();
    presses.current = [];
    setTokens([]);
  };
  return { tokens, onPress: clearTimers, onRelease, reset };
}
