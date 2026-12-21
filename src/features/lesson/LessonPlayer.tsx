import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import { useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';
import { isFast } from '../../learning/mastery';
import { award, type Milestone } from '../../learning/milestones';
import { introduce, recordOutcome } from '../../learning/progress';
import { advance, current, isExam, isFinished, startSession, type Session } from '../../learning/session';
import type { LessonPlan, Outcome } from '../../learning/types';
import { tokenize } from '../../morse/code';
import { useStore } from '../../store/useStore';
import { Copy, Introduce, Recall, Recognise, Send, type SendExtra } from './exercises';
import { Feedback } from './Feedback';
import { APP_NAME } from '../../appName';

export interface LessonResult {
  session: Session;
  xp: number;
  earned: Milestone[];
}

interface Props {
  plan: LessonPlan;
  onlyDueXp?: boolean;
  onExit: () => void;
  onFinish: (result: LessonResult) => void;
}

export function LessonPlayer({ plan, onlyDueXp = false, onExit, onFinish }: Props) {
  const [session, setSession] = useState(() => startSession(plan));
  const [answered, setAnswered] = useState<{ outcome: Outcome; extra: SendExtra | null } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const totals = useRef({ xp: 0, earned: [] as Milestone[], seen: new Set<string>() });
  const setInLesson = useStore((s) => s.setInLesson);
  const characters = useStore((s) => s.save.characters);
  const exam = isExam(plan);

  useEffect(() => {
    setInLesson(true);
    document.title = `${plan.title} · ${APP_NAME}`;
    return () => {
      setInLesson(false);
      engine.stop();
    };
  }, [plan.title, setInLesson]);

  const exercise = current(session);
  if (!exercise) return null;

  const known = [
    ...new Set([
      ...Object.keys(characters),
      ...(plan.type === 'testout' ? plan.newCharacters : []),
      ...(exercise.kind === 'copy' ? tokenize(exercise.text).filter((t) => t !== ' ') : []),
    ]),
  ];

  const answer = (outcome: Outcome, extra?: SendExtra) => {
    if (answered) return;
    const now = new Date();
    const t = totals.current;
    useStore.getState().update((save) => {
      const r = recordOutcome(save, outcome, { now, answered: t.seen, onlyDueXp, adaptive: !exam });
      const events = [
        ...(outcome.ok && outcome.exercise.kind === 'copy' && !outcome.exercise.story
          ? ['word' as const]
          : []),
        ...(outcome.goodTiming ? ['good-send' as const] : []),
      ];
      const a = award(r.save, events, now);
      t.xp += r.xp;
      t.earned.push(...a.earned);
      return a.save;
    });
    for (const a of outcome.answers) if (a.kind !== 'sent') t.seen.add(a.char);
    setAnswered({ outcome, extra: extra ?? null });
  };

  const next = () => {
    const outcome = answered?.outcome ?? null;
    if (exercise.kind === 'introduce')
      useStore.getState().update((s) => introduce(s, exercise.char, new Date()));
    const slow =
      !!outcome &&
      outcome.ok &&
      outcome.exercise.kind === 'recall' &&
      !useStore.getState().save.settings.relaxedTiming &&
      outcome.answers.some((a) => a.ms !== null && !isFast(a));
    const after = advance(
      session,
      outcome,
      Object.keys(useStore.getState().save.characters),
      slow,
      Math.random,
    );
    setAnswered(null);
    if (isFinished(after)) {
      engine.stop();
      onFinish({ session: after, xp: totals.current.xp, earned: totals.current.earned });
    } else setSession(after);
  };

  const shared = {
    known,
    outcome: answered?.outcome ?? null,
    onAnswer: answer,
    canReplay: plan.type !== 'testout',
    ...(exam ? { play: { staticLevel: 0 } } : {}),
  };
  const adaptive = exam ? {} : { play: { staticLevel: useStore.getState().save.difficulty.staticLevel } };

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        maxWidth: 640,
        mx: 'auto',
        px: 2,
        display: 'flex',
        flexDirection: 'column',
        pt: 'calc(8px + env(safe-area-inset-top))',
        pb: 'calc(12px + env(safe-area-inset-bottom))',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <IconButton aria-label="Leave lesson" onClick={() => setLeaving(true)} sx={{ ml: -1.5 }}>
          <CloseRounded />
        </IconButton>
        <LinearProgress
          variant="determinate"
          aria-label="Lesson progress"
          sx={{ flex: 1 }}
          value={(session.index / session.queue.length) * 100}
        />
      </Box>

      <Box key={session.index} sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {exercise.kind === 'introduce' && <Introduce exercise={exercise} onDone={next} />}
        {exercise.kind === 'recognise' && <Recognise exercise={exercise} {...shared} />}
        {exercise.kind === 'recall' && <Recall exercise={exercise} {...shared} />}
        {exercise.kind === 'send' && <Send exercise={exercise} {...shared} />}
        {exercise.kind === 'copy' && <Copy exercise={exercise} {...shared} {...adaptive} />}
      </Box>

      {answered && (
        <Feedback
          key={`f${session.index}`}
          outcome={answered.outcome}
          extra={answered.extra}
          seed={session.index}
          onContinue={next}
        />
      )}

      <Dialog open={leaving} onClose={() => setLeaving(false)}>
        <DialogTitle>Leave this lesson?</DialogTitle>
        <DialogContent>
          Your answers so far are saved, but the lesson will start again next time.
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onExit}>Leave</Button>
          <Button variant="contained" onClick={() => setLeaving(false)}>
            Keep going
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
