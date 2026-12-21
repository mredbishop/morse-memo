import { useEffect, type RefObject } from 'react';
import { engine, type Playback } from './engine';

/**
 * Sets data-lit on an element in time with the tone. `follow` must stay false while a
 * question is unanswered, or the light would give the answer away.
 */
export function useBlink(ref: RefObject<HTMLElement | null>, follow: boolean, steady = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !follow) return;
    let frame = 0;
    const run = (playback: Playback | null) => {
      cancelAnimationFrame(frame);
      if (!playback) {
        el.dataset.lit = 'false';
        return;
      }
      if (steady) {
        el.dataset.lit = 'true';
        return;
      }
      const tick = () => {
        const t = (performance.now() - playback.startedAt) / 1000;
        const lit = playback.timeline.tones.some((x) => t >= x.start && t < x.start + x.duration);
        if (el.dataset.lit !== String(lit)) el.dataset.lit = String(lit);
        frame = requestAnimationFrame(tick);
      };
      tick();
    };
    const off = engine.onPlayback(run);
    return () => {
      off();
      cancelAnimationFrame(frame);
      el.dataset.lit = 'false';
    };
  }, [ref, follow, steady]);
}
