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
import { classify, gradeSend } from '../../learning/sending';
import type { Exercise, Outcome } from '../../learning/types';
import { labelOf, nameOf, soundOf, soundWord, tokenize } from '../../morse/code';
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

  /** One listen, then the letter appears. */
  const listen = useCallback(async () => {
    setBlocked(false);
    const heard = await play(char);
    if (heard) setShown(true);
    return heard;
  }, [char, play]);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      const heard = await listen();
      if (live && !heard) setBlocked(true);
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [listen]);

  return (
    <Stage
      title={shown ? `This is ${nameOf(char)}` : 'New sound. Just listen.'}
      lamp={<SignalLamp reveal size={88} />}
      onKey={(e) => {
        if (e.key === 'Enter' && shown && !ownButton(e)) onDone();
      }}
      controls={
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          <Button variant="outlined" onClick={() => void listen()}>
            {blocked ? 'Tap to listen' : 'Listen again'}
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

/**
 * A letter that's picked first and confirmed second. The response time is taken when it's
 * picked, so confirming never makes anyone look slower.
 */
function usePick(
  exercise: Of<'recognise'> | Of<'recall'>,
  locked: boolean,
  measure: () => { ms: number | null; replayed: boolean },
  onAnswer: (outcome: Outcome) => void,
) {
  const [picked, setPicked] = useState<{ given: string; ms: number | null } | null>(null);
  return {
    picked: picked?.given ?? null,
    pick: (given: string) => {
      if (!locked && given !== picked?.given) setPicked({ given, ms: measure().ms });
    },
    confirm: () => {
      if (locked || !picked) return;
      const { replayed } = measure();
      onAnswer(gradeSingle(exercise, picked.given, replayed ? null : picked.ms, replayed));
    },
  };
}

/** Clearing disables the Clear button, so hand focus back rather than lose it. */
const refocus = (button: HTMLElement) => {
  const stage = button.closest<HTMLElement>('[data-testid="exercise"]');
  (stage?.querySelector<HTMLElement>('[data-testid="keyer"]') ?? stage)?.focus({ preventScroll: true });
};

const ClearButton = ({ disabled, onClear }: { disabled: boolean; onClear: () => void }) => (
  <Button
    variant="outlined"
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      onClear();
      refocus(e.currentTarget);
    }}
    sx={{ px: 1 }}
  >
    Clear
  </Button>
);

const CheckButton = ({ disabled, onClick }: { disabled: boolean; onClick: () => void }) => (
  <Button
    variant="contained"
    size="large"
    fullWidth
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
  >
    Check
  </Button>
);

export function Recognise({
  exercise,
  outcome,
  onAnswer,
  canReplay = true,
  play = {},
}: ExerciseProps<Of<'recognise'>>) {
  const { char, choices } = exercise;
  const { status, heardAll, replay, measure } = usePrompt(char, play, !outcome);
  const heard = heardAll || status === 'playing' || status === 'played';
  const { picked, pick, confirm } = usePick(exercise, !!outcome || !heard, measure, onAnswer);
  return (
    <Stage
      title="Which one did you hear?"
      lamp={<SignalLamp reveal={!!outcome} />}
      onKey={(e) => {
        if (outcome || onReplayKey(e, replay, canReplay || status === 'idle' || status === 'blocked')) return;
        if (e.key === 'Enter' && !ownButton(e)) return confirm();
        const typed = keyToChar(e.key);
        const digits = choices.some((c) => /\d/.test(c));
        const byNumber = digits ? undefined : choices[Number(e.key) - 1];
        const given = byNumber ?? choices.find((c) => c === typed);
        if (given) pick(given);
      }}
      controls={
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          {choices.map((c) => {
            const chosen = !outcome && c === picked;
            const right = outcome && c === char;
            const wrong = outcome && !outcome.ok && outcome.given[0] === c;
            return (
              <ButtonBase
                key={c}
                aria-label={nameOf(c)}
                disabled={!!outcome || !heard}
                aria-pressed={c === (outcome ? outcome.given[0] : picked)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c)}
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
                  ...(chosen && {
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    borderColor: 'primary.light',
                    boxShadow: `0 5px 0 ${t.palette.primary.dark}, 0 0 22px ${t.palette.glow}`,
                  }),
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
          <Box sx={{ gridColumn: '1 / -1' }}>
            <CheckButton disabled={!!outcome || !picked} onClick={confirm} />
          </Box>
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
  const { status, heardAll, replay, measure } = usePrompt(exercise.char, play, !outcome);
  const heard = heardAll || status === 'playing' || status === 'played';
  const { picked, pick, confirm } = usePick(exercise, !!outcome || !heard, measure, onAnswer);
  // Numbers and signs make the keyboard taller, so everything above it shrinks.
  const box = known.some((c) => !/^[A-Z]$/.test(c)) ? 60 : 88;
  const shown = outcome?.given[0] ?? picked;
  return (
    <Stage
      title="Type what you hear"
      lamp={<SignalLamp reveal={!!outcome} size={box} />}
      onKey={(e) => {
        if (outcome || onReplayKey(e, replay, canReplay || status === 'idle' || status === 'blocked')) return;
        if (e.key === 'Enter' && !ownButton(e)) return confirm();
        const given = keyToChar(e.key);
        if (given && known.includes(given)) pick(given);
      }}
      controls={
        <Box sx={{ display: 'grid', gap: 1.25 }}>
          <AnswerPad known={known} onKey={pick} disabled={!!outcome} selected={picked} />
          <CheckButton disabled={!!outcome || !picked} onClick={confirm} />
        </Box>
      }
    >
      <ListenButton status={status} onClick={replay} canReplay={canReplay && !outcome} />
      <Box
        sx={(t) => ({
          width: box,
          height: box,
          borderRadius: '20px',
          border: shown ? `3px solid ${t.palette.primary.main}` : `3px dashed ${t.palette.divider}`,
          display: 'grid',
          placeItems: 'center',
          fontFamily: 'h1.fontFamily',
          fontSize: box * 0.6,
          fontWeight: 600,
        })}
      >
        {shown ? labelOf(shown) : '?'}
      </Box>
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
  const { status, heardAll, replay } = usePrompt(exercise.text, play, !outcome);
  const [typed, setTyped] = useState<string[]>([]);
  const expected = tokenize(exercise.text);
  const limit = expected.length + 10;
  const add = (c: string) => {
    if (!outcome) setTyped((t) => (t.length < limit ? [...t, c] : t));
  };
  const back = () => {
    if (!outcome) setTyped((t) => t.slice(0, -1));
  };
  // Pauses between words are long enough to sound like the end, and checking stops the sound,
  // so a message can't be checked until all of it has played.
  const canCheck = !outcome && heardAll && typed.some((c) => c !== ' ');
  const submit = () => {
    if (canCheck) onAnswer(gradeCopy(exercise, expected, typed));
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
          <AnswerPad known={known} onKey={add} onBackspace={back} disabled={!!outcome} />
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.6fr', gap: 1 }}>
            <ClearButton disabled={!!outcome || typed.length === 0} onClear={() => setTyped([])} />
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
              disabled={!canCheck}
              sx={{ px: 1, whiteSpace: 'nowrap' }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={submit}
            >
              {status === 'playing' && !heardAll ? 'Still playing…' : 'Check'}
            </Button>
          </Box>
        </Box>
      }
    >
      <ListenButton status={status} onClick={replay} canReplay={canReplay && !outcome} />
    </Stage>
  );
}

const MAX_TAPS = 8;

export function Send({ exercise, outcome, onAnswer }: ExerciseProps<Of<'send'>>) {
  const { char } = exercise;
  const { play, stop } = useMorse();
  const dotMs = useStore((s) => s.save.sending.dotMs);
  const [presses, setPresses] = useState<number[]>([]);
  const locked = !!outcome;

  const confirm = () => {
    if (locked || presses.length === 0) return;
    const result = gradeSend(char, presses, dotMs);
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
      { presses, advice: result.advice },
    );
  };
  const clear = () => {
    if (!locked) setPresses([]);
  };

  return (
    <Stage
      title="Your turn. Send this letter."
      lamp={null}
      autoFocus={false}
      onKey={(e) => {
        const onKeyer = (e.target as HTMLElement).dataset.testid === 'keyer';
        if (ownButton(e) && !onKeyer) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          confirm();
        } else if (e.key === 'Backspace') clear();
      }}
      controls={
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          <Box
            role="status"
            aria-label="What you tapped"
            data-testid="tapped"
            sx={(t) => ({
              minHeight: 48,
              borderRadius: '16px',
              px: 2,
              display: 'grid',
              placeItems: 'center',
              textAlign: 'center',
              fontSize: presses.length ? 20 : 16,
              fontWeight: 800,
              color: presses.length ? 'text.primary' : 'text.secondary',
              border: presses.length
                ? `3px solid ${t.palette.primary.main}`
                : `3px dashed ${t.palette.divider}`,
            })}
          >
            {presses.length ? soundOf(classify(presses, dotMs)) : 'Tap below, or hold Space'}
          </Box>
          <Box sx={{ pb: '10px' }}>
            <Keyer
              disabled={locked}
              onPress={stop}
              onRelease={(held) => setPresses((p) => (p.length < MAX_TAPS ? [...p, held] : p))}
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 1 }}>
            <ClearButton disabled={locked || presses.length === 0} onClear={clear} />
            <CheckButton disabled={locked || presses.length === 0} onClick={confirm} />
          </Box>
        </Box>
      }
    >
      <Typography
        sx={{
          fontFamily: 'h1.fontFamily',
          fontWeight: 600,
          fontSize: 88,
          lineHeight: 1,
          color: 'accentText',
        }}
      >
        {labelOf(char)}
      </Typography>
      <Button variant="outlined" disabled={locked} onClick={() => void play(char)}>
        Remind me
      </Button>
    </Stage>
  );
}
