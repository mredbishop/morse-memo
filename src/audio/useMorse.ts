import { useCallback, useEffect, useRef, useState } from 'react';
import { TUNING } from '../learning/tuning';
import { useStore } from '../store/useStore';
import { engine, type Playback, type PlayOptions } from './engine';

export function playOptions(extra: Partial<PlayOptions> = {}): PlayOptions {
  const { settings, difficulty } = useStore.getState().save;
  return {
    characterWpm: TUNING.characterWpm,
    overallWpm: difficulty.overallWpm,
    toneHz: settings.toneHz,
    volume: settings.volume,
    silent: settings.signalMode === 'flash',
    vibration: settings.vibration,
    ...extra,
  };
}

export const playMorse = (text: string, extra?: Partial<PlayOptions>) =>
  engine.play(text, playOptions(extra));

/** One-off sounds outside a question, stopped when the component goes away. */
export function useMorse() {
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => engine.stop(), []);
  const play = useCallback(async (text: string, extra?: Partial<PlayOptions>) => {
    const playback = await playMorse(text, extra);
    if (!playback) return false;
    setPlaying(true);
    const finished = await playback.done;
    setPlaying(false);
    return finished;
  }, []);
  return { play, playing, stop: () => engine.stop() };
}

/** A short quiet moment before each question, so it stands apart from the last one. */
const PROMPT_DELAY_MS = 400;

export type PromptStatus = 'idle' | 'playing' | 'played' | 'blocked';

/** Plays a question's sound and times the response to it. */
export function usePrompt(text: string, extra: Partial<PlayOptions>, active: boolean) {
  const [status, setStatus] = useState<PromptStatus>('idle');
  const [heardAll, setHeardAll] = useState(false);
  const playback = useRef<Playback | null>(null);
  const plays = useRef(0);
  const latest = useRef(0);
  const interrupted = useRef(false);
  const options = useRef(extra);
  const isActive = useRef(active);
  isActive.current = active;

  const start = useCallback(async () => {
    const run = ++latest.current;
    setStatus('playing');
    const p = await playMorse(text, options.current);
    if (run !== latest.current) return;
    if (!p) {
      setStatus('blocked');
      return;
    }
    playback.current = p;
    plays.current++;
    const finished = await p.done;
    if (finished) setHeardAll(true);
    // A replay cuts this sound off, and that mustn't lock the answers.
    if (run === latest.current) setStatus(finished ? 'played' : 'idle');
  }, [text]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => !cancelled && void start(), PROMPT_DELAY_MS);
    // An interrupted prompt starts afresh and isn't held against the learner.
    const onVisibility = () => {
      if (!isActive.current) return;
      if (document.hidden) {
        interrupted.current = true;
        engine.stop();
      } else {
        plays.current = 0;
        void start();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      engine.stop();
    };
  }, [start]);

  /** Response time from the end of the last tone; null when it can't be judged. */
  const measure = () => {
    const replayed = plays.current > 1;
    const p = playback.current;
    if (!p || replayed || interrupted.current) return { ms: null, replayed };
    const ms = Math.max(0, Math.round(performance.now() - p.endsAt));
    return { ms: ms > TUNING.discardMs ? null : ms, replayed };
  };

  /** `heardAll` stays true once the prompt has played to the end, even during a replay. */
  return { status, heardAll, replay: start, measure };
}
