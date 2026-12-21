import CancelRounded from '@mui/icons-material/CancelRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useEffect, useRef } from 'react';
import { engine } from '../../audio/engine';
import { useMorse } from '../../audio/useMorse';
import { align } from '../../learning/grading';
import type { Outcome } from '../../learning/types';
import { labelOf, nameOf, patternOf, soundWord, tokenize } from '../../morse/code';
import { useStore } from '../../store/useStore';
import { MONO } from '../../theme/theme';
import type { SendExtra } from './exercises';

const CHEERS = [
  'Loud and clear!',
  'Shipshape!',
  'Bang on!',
  'You heard it!',
  'Aye, spot on!',
  'Bright as a beam!',
];
const FOGGY = [
  'Foggy one. Listen again.',
  'Choppy waters. It’ll come back.',
  'Nearly. Let it ring once more.',
];

/** Bars showing the learner's timing against the ideal. */
function TimingBars({ char, presses }: { char: string; presses: number[] }) {
  const { dotMs } = useStore.getState().save.sending;
  const ideal = [...patternOf(char)].map((x) => (x === '-' ? 3 : 1) * dotMs);
  const total = Math.max(...[ideal, presses].map((r) => r.reduce((a, b) => a + b, 0)), 1);
  const row = (label: string, values: number[], colour: string) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: '56px 1fr', alignItems: 'center' }}>
      <Typography variant="caption" sx={{ fontWeight: 700 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', gap: '6px' }}>
        {values.map((v, i) => (
          <Box
            key={i}
            sx={{ height: 12, borderRadius: 1, bgcolor: colour, width: `${(v / total) * 85}%`, minWidth: 6 }}
          />
        ))}
      </Box>
    </Box>
  );
  return (
    <Box aria-hidden sx={{ display: 'grid', gap: 0.75 }}>
      {row('Target', ideal, 'text.secondary')}
      {row('Yours', presses, 'primary.main')}
    </Box>
  );
}

export function Feedback({
  outcome,
  extra,
  seed,
  onContinue,
}: {
  outcome: Outcome;
  extra: SendExtra | null;
  seed: number;
  onContinue: () => void;
}) {
  const { exercise, ok, given } = outcome;
  const { play } = useMorse();
  const button = useRef<HTMLButtonElement>(null);
  const isCopy = exercise.kind === 'copy';
  const target = isCopy ? exercise.text : 'char' in exercise ? exercise.char : '';
  const heardAs = !isCopy && !ok ? (given[0] ?? null) : null;

  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    engine.stop();
    engine.effect(ok ? 'correct' : 'missed', useStore.getState().save.settings.effectsVolume);
    let live = true;
    const timer = setTimeout(async () => {
      // Only a miss is replayed: after a right answer it would just crowd the next sound.
      if (isCopy || ok) return;
      const done = await play(target);
      // After a mix-up, play what they chose too, so the difference is clear.
      if (done && live && heardAs && exercise.kind !== 'send') {
        await new Promise((r) => setTimeout(r, 700));
        if (live) void play(heardAs);
      }
    }, 550);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [exercise, heardAs, isCopy, ok, play, target]);

  const Icon = ok ? CheckCircleRounded : CancelRounded;
  const message = extra ? extra.advice : ok ? CHEERS[seed % CHEERS.length] : FOGGY[seed % FOGGY.length];

  return (
    <Box
      data-testid="feedback"
      sx={(t) => ({
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 20,
        bgcolor: 'background.paper',
        borderTop: `4px solid ${ok ? t.palette.success.main : t.palette.error.main}`,
        borderRadius: '24px 24px 0 0',
        boxShadow: '0 -8px 30px #0005',
        p: 2.5,
        animation: 'slide-up 260ms cubic-bezier(.2,1.3,.4,1)',
        '@keyframes slide-up': { from: { transform: 'translateY(80px)', opacity: 0 } },
        pb: 'calc(16px + env(safe-area-inset-bottom))',
      })}
    >
      <Box sx={{ maxWidth: 600, mx: 'auto', display: 'grid', gap: 1.5 }}>
        <Box role="status" sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Icon sx={{ fontSize: 36, color: ok ? 'success.main' : 'error.main' }} />
          <Box>
            <Typography variant="h3" component="p" sx={{ color: ok ? 'success.main' : 'error.main' }}>
              {ok ? 'Correct' : 'Not quite'}
            </Typography>
            <Typography>{message}</Typography>
          </Box>
        </Box>
        {isCopy ? (
          <Box
            sx={{
              fontFamily: MONO,
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: 2,
              overflowWrap: 'anywhere',
            }}
          >
            <Decoded text={exercise.text} given={given} />
            {exercise.hint && <Typography sx={{ letterSpacing: 0 }}>Means “{exercise.hint}”</Typography>}
          </Box>
        ) : (
          <Box sx={{ display: 'flex', gap: 3, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <Typography component="p" sx={{ fontSize: 22, fontWeight: 800 }}>
              {labelOf(target)}
              {nameOf(target) !== labelOf(target) && `, ${nameOf(target)},`} is “{soundWord(target)}”
            </Typography>
            {heardAs && (
              <Typography sx={{ color: 'text.secondary' }}>
                {exercise.kind === 'send' ? 'That sounded like' : 'You chose'} {labelOf(heardAs)}, “
                {soundWord(heardAs)}”
              </Typography>
            )}
          </Box>
        )}
        {extra && 'char' in exercise && <TimingBars char={exercise.char} presses={extra.presses} />}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1.5 }}>
          <Button variant="outlined" aria-label="Hear it again" onClick={() => void play(target)}>
            <VolumeUpRounded />
          </Button>
          <Button
            ref={button}
            onKeyDown={(e) => {
              if (e.repeat) e.preventDefault();
            }}
            variant="contained"
            color={ok ? 'success' : 'primary'}
            onClick={onContinue}
          >
            Continue
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

/** The message, with missed characters underlined as well as coloured. */
export function Decoded({ text, given }: { text: string; given: string[] }) {
  const tokens = tokenize(text);
  const wanted = tokens.filter((t) => t !== ' ');
  const aligned = align(
    wanted,
    given.filter((t) => t !== ' '),
  );
  let i = 0;
  return (
    <>
      {tokens.map((t, k) => {
        if (t === ' ') return ' ';
        const right = aligned[i]?.given === t;
        i++;
        return (
          <Box
            key={k}
            component="span"
            sx={
              right
                ? {}
                : {
                    color: 'error.main',
                    textDecoration: 'underline',
                    textDecorationThickness: 3,
                    textUnderlineOffset: 5,
                  }
            }
          >
            {labelOf(t)}
          </Box>
        );
      })}
    </>
  );
}
