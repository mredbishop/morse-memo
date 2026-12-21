import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';
import { playMorse } from '../../audio/useMorse';
import { AnswerPad } from '../../components/AnswerPad';
import { Dit } from '../../components/Dit';
import { SignalLamp } from '../../components/SignalLamp';
import { gradeSingle } from '../../learning/grading';
import { knownCharacters } from '../../learning/mastery';
import { pick } from '../../learning/random';
import { labelOf } from '../../morse/code';
import { useStore } from '../../store/useStore';
import { keyToChar, Stage } from '../lesson/exercises';
import { countToday, ModeFrame } from './ModeFrame';
import { useRecorder } from './useRecorder';

const LENGTH = 60;

export function SpeedRun() {
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [left, setLeft] = useState(LENGTH);
  const [score, setScore] = useState(0);
  const [last, setLast] = useState<{ char: string; ok: boolean } | null>(null);
  const [record] = useState(() => useStore.getState().save.bests.speedRun);
  const [known] = useState(() => knownCharacters(useStore.getState().save));
  const target = useRef('');
  const endsAt = useRef(0);
  const save = useRecorder(false);

  const ask = (previous: string) => {
    target.current = pick(
      known.filter((c) => c !== previous),
      Math.random,
    );
    void playMorse(target.current).then((p) => {
      endsAt.current = p?.endsAt ?? 0;
    });
  };

  useEffect(() => {
    if (phase !== 'running') return;
    const finish = performance.now() + LENGTH * 1000;
    const timer = setInterval(() => {
      const remaining = Math.ceil((finish - performance.now()) / 1000);
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) setPhase('done');
    }, 200);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'done') return;
    engine.stop();
    countToday();
    useStore
      .getState()
      .update((s) => ({ ...s, bests: { ...s.bests, speedRun: Math.max(s.bests.speedRun, score) } }));
  }, [phase, score]);
  useEffect(() => () => engine.stop(), []);

  const answer = (given: string) => {
    if (phase !== 'running' || !known.includes(given)) return;
    const char = target.current;
    const ms = endsAt.current ? Math.max(0, Math.round(performance.now() - endsAt.current)) : null;
    const outcome = gradeSingle({ kind: 'recall', char }, given, ms, false);
    save(outcome);
    if (outcome.ok) setScore((n) => n + 1);
    setLast({ char, ok: outcome.ok });
    ask(char);
  };

  return (
    <ModeFrame
      title="Speed run"
      status={phase === 'running' ? `${left} s` : `Best: ${Math.max(record, score)}`}
    >
      {phase === 'running' ? (
        <Stage
          title={`${score} correct`}
          lamp={<SignalLamp />}
          onKey={(e) => {
            const c = keyToChar(e.key);
            if (c) answer(c);
          }}
          controls={<AnswerPad known={known} onKey={answer} />}
        >
          <Typography
            role="status"
            sx={{ minHeight: 28, fontWeight: 800, color: last?.ok ? 'success.main' : 'error.main' }}
          >
            {last && (last.ok ? `${labelOf(last.char)} is right` : `That was ${labelOf(last.char)}`)}
          </Typography>
        </Stage>
      ) : (
        <Box
          sx={{
            flex: 1,
            display: 'grid',
            placeContent: 'center',
            justifyItems: 'center',
            gap: 2.5,
            textAlign: 'center',
          }}
        >
          <Dit mood={phase === 'done' ? (score > record ? 'party' : 'happy') : 'idle'} size={104} />
          <Typography variant="h1">
            {phase === 'done' ? `${score} in 60 seconds` : 'Ready to race?'}
          </Typography>
          <Typography>
            {phase === 'done'
              ? score > record
                ? 'A new personal best!'
                : `Your best is ${record}. Go again?`
              : 'Type each sound as fast as you can. The next one plays straight away.'}
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => {
              setScore(0);
              setLast(null);
              setLeft(LENGTH);
              setPhase('running');
              ask('');
            }}
          >
            {phase === 'done' ? 'Go again' : 'Start'}
          </Button>
        </Box>
      )}
    </ModeFrame>
  );
}
