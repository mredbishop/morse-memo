import Button from '@mui/material/Button';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { isInstalled } from '../../install';
import { masteryOf } from '../../learning/mastery';
import { award, type Milestone } from '../../learning/milestones';
import { completeLesson, lessonsToday } from '../../learning/progress';
import { summarise, type Summary } from '../../learning/session';
import { TUNING } from '../../learning/tuning';
import type { LessonPlan } from '../../learning/types';
import { unitById } from '../../content/units';
import { useStore } from '../../store/useStore';
import type { SaveData } from '../../store/schema';
import { Complete } from './Complete';
import { LessonPlayer, type LessonResult } from './LessonPlayer';

interface Done {
  summary: Summary;
  xp: number;
  earned: Milestone[];
  freezesUsed: number;
  passedUnit: number | null;
  improved: string[];
  returning: string[];
  firstEver: boolean;
}

/** Runs a plan from first prompt to the results screen. */
export function LessonFlow({
  build,
  onRetry,
}: {
  build: (save: SaveData) => LessonPlan;
  onRetry: () => void;
}) {
  const [before] = useState(() => useStore.getState().save);
  const [plan] = useState(() => build(before));
  const [done, setDone] = useState<Done | null>(null);
  const navigate = useNavigate();
  const streak = useStore((s) => s.save.streak.current);
  const onlyDueXp =
    lessonsToday(before, plan.id, new Date()) >= TUNING.xp.fullRepeats && plan.id.startsWith('u');

  const finish = ({ session, xp, earned }: LessonResult) => {
    const now = new Date();
    const summary = summarise(session, before.settings.relaxedTiming);
    let freezesUsed = 0;
    let passedUnit: number | null = null;
    let bonus = 0;
    let more: Milestone[] = [];
    useStore.getState().update((save) => {
      const c = completeLesson(save, plan, summary.accuracy, summary.passed, now);
      ({ freezesUsed, passedUnit } = c);
      bonus = c.bonusXp;
      const story = plan.type === 'story';
      const a = award(
        c.save,
        [...(story ? ['story' as const] : []), ...(story && plan.unit === 8 ? ['radio' as const] : [])],
        now,
      );
      more = a.earned;
      return a.save;
    });
    const after = useStore.getState().save;
    const missed = new Set(
      session.outcomes.flatMap((o) => o.answers.filter((a) => !a.ok).map((a) => a.char)),
    );
    setDone({
      summary,
      freezesUsed,
      passedUnit,
      xp: xp + bonus,
      earned: [...earned, ...more],
      improved: Object.keys(after.characters)
        .filter(
          (c) => !missed.has(c) && masteryOf(after.characters[c]) > masteryOf(before.characters[c]) + 0.05,
        )
        .slice(0, 8),
      returning: [...missed].slice(0, 8),
      firstEver: Object.keys(before.course.lessons).length === 0,
    });
    if (Object.keys(before.course.lessons).length === 0)
      void navigator.storage?.persist?.().catch(() => false);
  };

  if (!done)
    return <LessonPlayer plan={plan} onlyDueXp={onlyDueXp} onExit={() => navigate('/')} onFinish={finish} />;

  const { summary, passedUnit } = done;
  const common = {
    xp: done.xp,
    accuracy: summary.accuracy,
    medianMs: summary.medianMs,
    streak,
    freezesUsed: done.freezesUsed,
    earned: done.earned,
    improved: done.improved,
    returning: done.returning,
  };

  if (!summary.passed) {
    const why = !summary.accurateEnough
      ? 'You need 90% to pass. A quick tune-up on your trickiest sounds will help.'
      : 'Your ear is right, but a little slow. A quick tune-up will speed it up.';
    return (
      <Complete {...common} title="Nearly there" message={why} mood="missed" good={false}>
        {plan.type === 'checkpoint' && (
          <Button variant="contained" size="large" onClick={() => navigate(`/lesson/u${plan.unit}-tuneup`)}>
            Start a tune-up
          </Button>
        )}
        <Button variant="outlined" onClick={onRetry}>
          Try again
        </Button>
        <Button onClick={() => navigate('/')}>Back to the map</Button>
      </Complete>
    );
  }

  if (passedUnit) {
    return (
      <Complete
        {...common}
        big
        title={`${unitById(passedUnit)?.name ?? 'Harbour'} is lit!`}
        message={
          passedUnit === 8
            ? 'Every lamp in the harbour is burning. You know Morse code!'
            : 'Another lamp shines across the water.'
        }
      >
        <Button
          variant="contained"
          size="large"
          onClick={() => navigate('/', { state: { lit: passedUnit, from: plan.id } })}
        >
          See the harbour
        </Button>
      </Complete>
    );
  }

  return (
    <Complete
      {...common}
      title={plan.type === 'review' ? 'All caught up' : 'Lesson complete'}
      message={
        summary.accuracy >= 0.9 ? 'That was loud and clear.' : 'Good work. Every pass makes the sounds stick.'
      }
    >
      {plan.type === 'tuneup' && (
        <Button variant="contained" size="large" onClick={() => navigate(`/lesson/u${plan.unit}-checkpoint`)}>
          Retry the checkpoint
        </Button>
      )}
      <Button
        variant={plan.type === 'tuneup' ? 'outlined' : 'contained'}
        size="large"
        onClick={() => navigate('/', { state: { from: plan.id } })}
      >
        Continue
      </Button>
      {done.firstEver && !isInstalled() && (
        <Button onClick={() => navigate('/settings#install')}>
          Add Morse Memo to your home screen
        </Button>
      )}
    </Complete>
  );
}
