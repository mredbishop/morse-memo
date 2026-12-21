import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { engine, type Playback } from '../../audio/engine';
import { timelineFor } from '../../morse/timing';
import { useStore } from '../../store/useStore';
import { Copy, Introduce, Recall, Recognise, Send } from './exercises';

/** Fake audio: records what was played and lets the test end it. */
const played: string[] = [];
let finish: (ok: boolean) => void = () => {};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
  played.length = 0;
  vi.spyOn(engine, 'play').mockImplementation(async (text, options) => {
    // Like the real thing, a new sound cuts off the last one before it starts.
    finish(false);
    await Promise.resolve();
    played.push(text);
    const timeline = timelineFor(text, options);
    const startedAt = performance.now();
    return {
      timeline,
      startedAt,
      endsAt: startedAt + timeline.duration * 1000,
      done: new Promise<boolean>((r) => (finish = r)),
      stop: () => {},
    } satisfies Playback;
  });
  return () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  };
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const stage = () => screen.getByTestId('exercise');

describe('exercises', () => {
  it('plays a new sound once, then shows it, with a button to listen again', async () => {
    render(<Introduce exercise={{ kind: 'introduce', char: 'E' }} onDone={() => {}} />);
    await wait(400);
    expect(screen.getByRole('button', { name: 'Got it' })).toBeDisabled();
    finish(true);
    await wait(5000);
    expect(played).toEqual(['E']);
    expect(screen.getByText('dit')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Got it' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Listen again' }));
    await wait(100);
    expect(played).toEqual(['E', 'E']);
  });

  it('times a recognised sound from the end of the tone', async () => {
    const onAnswer = vi.fn();
    render(
      <Recognise
        exercise={{ kind: 'recognise', char: 'E', choices: ['T', 'E'] }}
        known={['E', 'T']}
        outcome={null}
        onAnswer={onAnswer}
      />,
    );
    await wait(400);
    expect(played).toEqual(['E']);
    await wait(60 + 500);
    fireEvent.click(screen.getByRole('button', { name: 'T' }));
    fireEvent.click(screen.getByRole('button', { name: 'E' }));
    expect(screen.getByRole('button', { name: 'E' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'T' })).toHaveAttribute('aria-pressed', 'false');
    // Picking isn't answering, and time spent confirming doesn't count.
    expect(onAnswer).not.toHaveBeenCalled();
    await wait(2000);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(onAnswer.mock.calls[0]?.[0]).toMatchObject({
      ok: true,
      answers: [{ kind: 'choice', ms: 500, replayed: false }],
    });
  });

  it('never counts a replayed prompt as fast, and gives nothing away in labels', async () => {
    const onAnswer = vi.fn();
    render(
      <Recall
        exercise={{ kind: 'recall', char: 'E' }}
        known={['E', 'T']}
        outcome={null}
        onAnswer={onAnswer}
      />,
    );
    await wait(400);
    const replay = screen.getByRole('button', { name: 'Play again' });
    fireEvent.click(replay);
    await wait(100);
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    fireEvent.keyDown(stage(), { key: 't' });
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(stage(), { key: 'Enter' });
    expect(onAnswer.mock.calls[0]?.[0].answers[0]).toMatchObject({
      ok: false,
      ms: null,
      replayed: true,
      heardAs: 'T',
    });
  });

  it('refuses replays in a test-out, by button or key', async () => {
    render(
      <Recall
        exercise={{ kind: 'recall', char: 'E' }}
        known={['E']}
        outcome={null}
        onAnswer={() => {}}
        canReplay={false}
      />,
    );
    await wait(400);
    expect(screen.queryByRole('button', { name: 'Play again' })).toBeNull();
    fireEvent.keyDown(stage(), { key: 'ArrowUp' });
    await wait(300);
    expect(played).toEqual(['E']);
  });

  it('ignores letters that have not been taught', async () => {
    const onAnswer = vi.fn();
    render(
      <Recall
        exercise={{ kind: 'recall', char: 'E' }}
        known={['E', 'T']}
        outcome={null}
        onAnswer={onAnswer}
      />,
    );
    await wait(400);
    fireEvent.keyDown(stage(), { key: 'q' });
    fireEvent.keyDown(stage(), { key: 'Enter' });
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Q' })).toBeDisabled();
  });

  it('changes nothing on screen in time with an unanswered prompt', async () => {
    const { container } = render(
      <Recall
        exercise={{ kind: 'recall', char: 'Y' }}
        known={['Y', 'T']}
        outcome={null}
        onAnswer={() => {}}
      />,
    );
    await wait(400);
    const frames = new Set<string>();
    for (let i = 0; i < 40; i++) {
      frames.add(container.innerHTML);
      await wait(20);
    }
    expect(frames.size).toBe(1);
    expect(screen.getByTestId('lamp').dataset.lit).toBe('false');
  });

  it('types and submits words, without Enter leaking to the next button', async () => {
    const onAnswer = vi.fn();
    render(
      <Copy exercise={{ kind: 'copy', text: 'TEE' }} known={['E', 'T']} outcome={null} onAnswer={onAnswer} />,
    );
    expect(stage()).toHaveFocus();
    for (const key of ['t', 'e', 't', 'Backspace', 'e']) fireEvent.keyDown(stage(), { key });
    expect(screen.getByTestId('typed')).toHaveTextContent('TEE');
    // It can't be checked part-way through: a pause between words isn't the end.
    await wait(400);
    expect(screen.getByRole('button', { name: 'Still playing…' })).toBeDisabled();
    expect(fireEvent.keyDown(stage(), { key: 'Enter' })).toBe(false);
    expect(onAnswer).not.toHaveBeenCalled();
    finish(true);
    await wait(0);
    expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled();
    // Listening again doesn't lock it.
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await wait(0);
    expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled();
    fireEvent.keyDown(stage(), { key: 'Enter' });
    expect(onAnswer.mock.calls[0]?.[0]).toMatchObject({ ok: true, accuracy: 1 });
  });

  it('grades sending with the Space bar', async () => {
    const onAnswer = vi.fn();
    render(<Send exercise={{ kind: 'send', char: 'A' }} known={['A']} outcome={null} onAnswer={onAnswer} />);
    const key = screen.getByTestId('keyer');
    for (const ms of [120, 360]) {
      fireEvent.keyDown(key, { code: 'Space' });
      fireEvent.keyDown(key, { code: 'Space', repeat: true });
      await wait(ms);
      fireEvent.keyUp(key, { code: 'Space' });
      await wait(120);
    }
    expect(screen.getByTestId('tapped')).toHaveTextContent('di-dah');
    await wait(5000);
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(key, { key: 'Enter' });
    expect(onAnswer.mock.calls[0]?.[0]).toMatchObject({ ok: true, goodTiming: true });
    expect(useStore.getState().save.sending.dotMs).toBe(120);
  });

  it('clears taps and typed letters to start again', async () => {
    const sent = vi.fn();
    const { unmount } = render(
      <Send exercise={{ kind: 'send', char: 'E' }} known={['E']} outcome={null} onAnswer={sent} />,
    );
    const key = screen.getByTestId('keyer');
    const tap = async () => {
      fireEvent.keyDown(key, { code: 'Space' });
      await wait(100);
      fireEvent.keyUp(key, { code: 'Space' });
    };
    await tap();
    await tap();
    expect(screen.getByTestId('tapped')).toHaveTextContent('di-dit');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(key).toHaveFocus();
    await tap();
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(sent.mock.calls[0]?.[0]).toMatchObject({ ok: true });
    unmount();

    render(
      <Copy exercise={{ kind: 'copy', text: 'TEE' }} known={['E', 'T']} outcome={null} onAnswer={() => {}} />,
    );
    fireEvent.keyDown(stage(), { key: 't' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('typed')).toHaveTextContent('Type as you listen');
    expect(stage()).toHaveFocus();
  });

  it.each(['recall', 'recognise'] as const)('keeps a %s letter picked during a replay', async (kind) => {
    const onAnswer = vi.fn();
    const props = { known: ['E', 'T'], outcome: null, onAnswer };
    render(
      kind === 'recall' ? (
        <Recall exercise={{ kind, char: 'E' }} {...props} />
      ) : (
        <Recognise exercise={{ kind, char: 'E', choices: ['E', 'T'] }} {...props} />
      ),
    );
    await wait(450);
    // The first sound is still playing.
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await wait(10);
    fireEvent.click(screen.getByRole('button', { name: 'E' }));
    expect(screen.getByRole('button', { name: 'E' })).toHaveAttribute('aria-pressed', 'true');
    finish(true);
    await wait(10);
    expect(screen.getByRole('button', { name: 'E' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(onAnswer.mock.calls[0]?.[0]).toMatchObject({ ok: true });
  });

  it('drops a press that is interrupted', async () => {
    const onAnswer = vi.fn();
    render(<Send exercise={{ kind: 'send', char: 'E' }} known={['E']} outcome={null} onAnswer={onAnswer} />);
    fireEvent.keyDown(screen.getByTestId('keyer'), { code: 'Space' });
    fireEvent(window, new Event('blur'));
    await wait(3000);
    expect(onAnswer).not.toHaveBeenCalled();
    finish(true);
  });
});
