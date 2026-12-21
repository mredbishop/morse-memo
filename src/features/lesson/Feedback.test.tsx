import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { engine } from '../../audio/engine';
import { gradeSingle } from '../../learning/grading';
import { Feedback } from './Feedback';

const played: string[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  played.length = 0;
  vi.spyOn(engine, 'play').mockImplementation(async (text) => {
    played.push(text);
    const timeline = { tones: [], duration: 0 };
    return { timeline, startedAt: 0, endsAt: 0, done: Promise.resolve(true), stop: () => {} };
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const show = async (given: string) => {
  const outcome = gradeSingle({ kind: 'recall', char: 'H' }, given, 500, false);
  render(<Feedback outcome={outcome} extra={null} seed={0} onContinue={() => {}} />);
  await act(() => vi.advanceTimersByTimeAsync(5000));
};

it('stays quiet after a right answer', async () => {
  await show('H');
  expect(played).toEqual([]);
});

it('replays both sounds after a mix-up', async () => {
  await show('S');
  expect(played).toEqual(['H', 'S']);
});
