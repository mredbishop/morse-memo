import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlayOptions } from '../../audio/engine';
import { useMorse, usePrompt } from '../../audio/useMorse';
import { AnswerPad } from '../../components/AnswerPad';
import { Dit } from '../../components/Dit';
import { Keyer } from '../../components/Keyer';
import { ListenButton } from '../../components/ListenButton';
import { SignalLamp } from '../../components/SignalLamp';
import { gradeCopy, gradeSingle } from '../../learning/grading';
import { gradeSend } from '../../learning/sending';
import type { Exercise, Outcome } from '../../learning/types';
import { labelOf, nameOf, patternOf, soundWord, tokenize } from '../../morse/code';
import { useStore } from '../../store/useStore';
import { MONO } from '../../theme/theme';

export type Of<K extends Exercise['kind']> = Extract<Exercise, { kind: K }>;

export interface ExerciseProps<E extends Exercise> {
  exercise: E;
  known: string[];
  /** Set once answered; the controls lock and results show. */
  outcome: Outcome | null;
  onAnswer: (outcome: Outcome, extra?: SendExtra) => void;
  canReplay?: boolean;
  play?: Partial<PlayOptions>;
}

export interface SendExtra {
  presses: number[];
  advice: string;
}

const PHYSICAL: Record<string, string> = { '+': '<AR>' };

/** Which character a physical key means. */
export const keyToChar = (key: string) => PHYSICAL[key] ?? (key.length === 1 ? key.toUpperCase() : null);

/** Prompt on top, answer controls in thumb reach. Takes focus so typing works at once. */
export function Stage({
  title,
  lamp,
  children,
  controls,
  onKey,
  autoFocus = true,
}: {
  title: string;
  lamp: ReactNode;
  children?: ReactNode;
  controls: ReactNode;
  onKey?: (e: React.KeyboardEvent) => void;
  /** Off when a control inside takes focus instead. */
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  return (
    <Box
      ref={ref}
      tabIndex={-1}
      role="group"
      aria-label={title}
      data-testid="exercise"
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        // Answering moves focus to Continue, and the same Enter press must not click it.
        if (e.key === 'Enter' && !ownButton(e)) e.preventDefault();
        onKey?.(e);
      }}
      sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, outline: 'none !important' }}
    >
      <Typography variant="h2" component="h1" sx={{ textAlign: 'center' }}>
        {title}
      </Typography>
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1.5,
          py: 1.5,
        }}
      >
        {lamp}
        {children}
      </Box>
      {controls}
    </Box>
  );
}

const onReplayKey = (e: React.KeyboardEvent, replay: () => void, allowed: boolean) => {
  if (e.key !== 'ArrowUp') return false;
  e.preventDefault();
  if (allowed) replay();
  return true;
};

const ownButton = (e: React.KeyboardEvent) => (e.target as HTMLElement).closest('button') !== null;

export function Introduce({ exercise: { char }, onDone }: { exercise: Of<'introduce'>; onDone: () => void }) {
  const { play } = useMorse();
  const [shown, setShown] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const run = useCallback(async () => {
    setBlocked(false);
    const ok = await play([char, char, char].join(' '), { overallWpm: 10 });
    if (!ok) return false;
    setShown(true);
    await new Promise((r) => setTimeout(r, 700));
    return true;
  }, [char, play]);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      const ok = await run();
      if (!live) return;
      if (ok) void play(char);
      else setBlocked(true);
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [run, play, char]);

  return (
    <Stage
      title={shown ? `This is ${nameOf(char)}` : 'New sound. Just listen.'}
      lamp={<SignalLamp reveal size={88} />}
      onKey={(e) => {
        if (e.key === 'Enter' && shown && !ownButton(e)) onDone();
      }}
      controls={
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          <Button variant="outlined" onClick={() => void (shown ? play(char) : run())}>
            {blocked ? 'Tap to listen' : 'Hear it again'}
          </Button>
          <Button variant="contained" size="large" disabled={!shown} onClick={onDone}>
            Got it
          </Button>
        </Box>
      }
    >
      <Box aria-live="polite" sx={{ minHeight: 170, display: 'grid', placeItems: 'center' }}>
        {shown ? (
          <Box sx={{ textAlign: 'center' }}>
            <Typography
              sx={{
                fontFamily: 'h1.fontFamily',
                fontWeight: 600,
                fontSize: 112,
                lineHeight: 1,
                color: 'accentText',
              }}
            >
              {labelOf(char)}
            </Typography>
            <Typography sx={{ fontSize: 24, fontWeight: 800 }}>{soundWord(char)}</Typography>
          </Box>
        ) : (
          <Dit mood="listening" size={80} />
        )}
      </Box>
    </Stage>
  );
}

export function Recognise({
  exercise,
  outcome,
  onAnswer,
  canReplay = true,
  play = {},
}: ExerciseProps<Of<'recognise'>>) {
  const { char, choices } = exercise;
  const { status, replay, measure } = usePrompt(char, play, !outcome);
  const heard = status !== 'blocked' && status !== 'idle';
  const answer = (given: string) => {
    if (outcome || !heard) return;
    const { ms, replayed } = measure();
    onAnswer(gradeSingle(exercise, given, ms, replayed));
  };
  return (
    <Stage
      title="Which one did you hear?"
      lamp={<SignalLamp reveal={!!outcome} />}
      onKey={(e) => {
        if (outcome || onReplayKey(e, replay, canReplay || status === 'idle' || status === 'blocked')) return;
        const typed = keyToChar(e.key);
        const digits = choices.some((c) => /\d/.test(c));
        const byNumber = digits ? undefined : choices[Number(e.key) - 1];
        const given = byNumber ?? choices.find((c) => c === typed);
        if (given) answer(given);
      }}
      controls={
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, pb: 1 }}>
          {choices.map((c) => {
            const right = outcome && c === char;
            const wrong = outcome && !outcome.ok && outcome.given[0] === c;
            return (
              <ButtonBase
                key={c}
                aria-label={nameOf(c)}
                disabled={!!outcome || !heard}
                onClick={() => answer(c)}
                sx={(t) => ({
                  height: choices.length > 2 ? 92 : 124,
                  borderRadius: '20px',
                  fontFamily: 'h1.fontFamily',
                  fontWeight: 600,
                  fontSize: 44,
                  bgcolor: 'raised',
                  border: `3px solid ${t.palette.divider}`,
                  boxShadow: `0 5px 0 ${t.palette.edge}`,
                  '&:active': { transform: 'translateY(4px)', boxShadow: 'none' },
                  ...(right && {
                    bgcolor: 'success.main',
                    color: 'success.contrastText',
                    borderColor: 'success.main',
                  }),
                  ...(wrong && {
                    bgcolor: 'error.main',
                    color: 'error.contrastText',
                    borderColor: 'error.main',
                  }),
                })}
              >
                {labelOf(c)}
              </ButtonBase>
            );
          })}
        </Box>
      }
    >
      <ListenButton status={status} onClick={replay} canReplay={canReplay && !outcome} />
    </Stage>
  );
}

export function Recall({
  exercise,
  outcome,
  onAnswer,
  known,
  canReplay = true,
  play = {},
}: ExerciseProps<Of<'recall'>>) {
  const { status, replay, measure } = usePrompt(exercise.char, play, !outcome);
  const heard = status !== 'blocked' && status !== 'idle';
  const answer = (given: string) => {
    if (outcome || !heard || !known.includes(given)) return;
    const { ms, replayed } = measure();
    onAnswer(gradeSingle(exercise, given, ms, replayed));
  };
  return (
    <Stage
      title="Type what you hear"
      lamp={<SignalLamp reveal={!!outcome} />}
      onKey={(e) => {
        if (outcome || onReplayKey(e, replay, canReplay || status === 'idle' || status === 'blocked')) return;
        const given = keyToChar(e.key);
        if (given && given !== ' ') answer(given);
      }}
      controls={<AnswerPad known={known} onKey={answer} disabled={!!outcome} />}
    >
      <Box
        sx={(t) => ({
          width: 88,
          height: 88,
          borderRadius: '20px',
          border: `3px dashed ${t.palette.divider}`,
          display: 'grid',
          placeItems: 'center',
          fontFamily: 'h1.fontFamily',
          fontSize: 52,
          fontWeight: 600,
        })}
      >
        {outcome?.given[0] ? labelOf(outcome.given[0]) : '?'}
      </Box>
      <ListenButton status={status} onClick={replay} canReplay={canReplay && !outcome} />
    </Stage>
  );
}

export function Copy({
  exercise,
  outcome,
  onAnswer,
  known,
  canReplay = true,
  play = {},
  title,
}: ExerciseProps<Of<'copy'>> & { title?: string }) {
  const { status, replay } = usePrompt(exercise.text, play, !outcome);
  const [typed, setTyped] = useState<string[]>([]);
  const expected = tokenize(exercise.text);
  const limit = expected.length + 10;
  const add = (c: string) => {
    if (!outcome) setTyped((t) => (t.length < limit ? [...t, c] : t));
  };
  const back = () => {
    if (!outcome) setTyped((t) => t.slice(0, -1));
  };
  const submit = () => {
    if (!outcome && typed.some((c) => c !== ' ')) onAnswer(gradeCopy(exercise, expected, typed));
  };
  return (
    <Stage
      title={title ?? (exercise.story ? 'What does the message say?' : 'Decode the word')}
      lamp={<SignalLamp reveal={!!outcome} size={72} />}
      onKey={(e) => {
        if (outcome || onReplayKey(e, replay, canReplay || status === 'idle' || status === 'blocked')) return;
        if (ownButton(e) && (e.key === ' ' || e.key === 'Enter')) return;
        if (e.key === 'Enter') submit();
        else if (e.key === 'Backspace') {
          e.preventDefault();
          back();
        } else {
          const c = keyToChar(e.key);
          if (c && (c === ' ' || known.includes(c))) {
            e.preventDefault();
            add(c);
          }
        }
      }}
      controls={
        <Box sx={{ display: 'grid', gap: 1.25 }}>
          <AnswerPad known={known} onKey={add} onBackspace={back} disabled={!!outcome} />
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 1 }}>
            <Button
              variant="outlined"
              disabled={!!outcome}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(' ')}
            >
              Space
            </Button>
            <Button
              variant="contained"
              disabled={!!outcome || !typed.some((c) => c !== ' ')}
              onMouseDown={(e) => e.preventDefault()}
              onClick={submit}
            >
              Check
            </Button>
          </Box>
        </Box>
      }
    >
      <Box
        data-testid="typed"
        aria-label="Your answer"
        sx={(t) => ({
          width: '100%',
          minHeight: 60,
          borderRadius: '16px',
          border: `3px dashed ${t.palette.divider}`,
          px: 2,
          py: 1,
          display: 'grid',
          placeItems: 'center',
          textAlign: 'center',
          fontFamily: MONO,
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: 2,
          overflowWrap: 'anywhere',
          whiteSpace: 'pre-wrap',
          color: typed.length ? 'text.primary' : 'text.secondary',
        })}
      >
        {typed.length ? typed.map(labelOf).join('') : 'Type as you listen'}
      </Box>
      <ListenButton status={status} onClick={replay} canReplay={canReplay && !outcome} />
    </Stage>
  );
}

export function Send({ exercise, outcome, onAnswer }: ExerciseProps<Of<'send'>>) {
  const { char } = exercise;
  const { play, stop } = useMorse();
  const presses = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [count, setCount] = useState(0);
  const target = patternOf(char).length;

  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    const { sending } = useStore.getState().save;
    const result = gradeSend(char, presses.current, sending.dotMs);
    useStore.getState().update((s) => ({ ...s, sending: { dotMs: result.dotMs } }));
    onAnswer(
      {
        exercise,
        ok: result.ok,
        accuracy: result.ok ? 1 : 0,
        given: result.sent ? [result.sent] : [],
        goodTiming: result.goodTiming,
        answers: [{ char, kind: 'sent', ok: result.ok, ms: null, heardAs: result.ok ? null : result.sent }],
      },
      { presses: presses.current, advice: result.advice },
    );
  };

  return (
    <Stage
      title="Your turn. Send this letter."
      lamp={null}
      autoFocus={false}
      controls={
        <Box sx={{ pb: 1.5 }}>
          <Keyer
            disabled={!!outcome}
            onPress={() => {
              clearTimeout(timer.current);
              stop();
            }}
            onRelease={(held) => {
              presses.current = [...presses.current, held];
              setCount(presses.current.length);
              const dot = useStore.getState().save.sending.dotMs;
              clearTimeout(timer.current);
              // Wait a little longer when there may be more to come.
              timer.current = setTimeout(
                finish,
                presses.current.length < target ? 1100 : Math.max(450, dot * 3),
              );
            }}
          />
        </Box>
      }
    >
      <Typography
        sx={{
          fontFamily: 'h1.fontFamily',
          fontWeight: 600,
          fontSize: 104,
          lineHeight: 1,
          color: 'accentText',
        }}
      >
        {labelOf(char)}
      </Typography>
      <Typography role="status" sx={{ color: 'text.secondary', minHeight: 24 }}>
        {count ? `${count} ${count === 1 ? 'tap' : 'taps'}` : 'Use the key below, or hold Space'}
      </Typography>
      <Button variant="outlined" disabled={!!outcome || count > 0} onClick={() => void play(char)}>
        Remind me
      </Button>
    </Stage>
  );
}
