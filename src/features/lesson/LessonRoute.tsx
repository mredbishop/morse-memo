import { useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { lessonById } from '../../content/lessons';
import { unitById } from '../../content/units';
import { buildLesson, buildTestOut, buildTuneUp } from '../../learning/build';
import { isLessonOpen } from '../../learning/progress';
import { useStore } from '../../store/useStore';
import { LessonFlow } from './LessonFlow';

export function LessonRoute() {
  const { lessonId = '' } = useParams();
  return <Lesson key={lessonId} id={lessonId} />;
}

function Lesson({ id }: { id: string }) {
  const [attempt, setAttempt] = useState(0);
  const tuneUp = Number(/^u([1-8])-tuneup$/.exec(id)?.[1] ?? 0);
  const def = lessonById(id);
  // Decided once: finishing a lesson changes what's open.
  const [open] = useState(() =>
    isLessonOpen(useStore.getState().save, tuneUp ? `u${tuneUp}-checkpoint` : id),
  );
  if (!def && !tuneUp) return <Navigate to="/" replace />;
  if (!open) return <Navigate to="/" replace state={{ locked: true }} />;
  return (
    <LessonFlow
      key={attempt}
      onRetry={() => setAttempt((n) => n + 1)}
      build={(save) => (def ? buildLesson(def, save, Math.random) : buildTuneUp(tuneUp, save, Math.random))}
    />
  );
}

export function TestOutRoute() {
  const { unitId } = useParams();
  const [attempt, setAttempt] = useState(0);
  const unit = unitById(Number(unitId));
  if (!unit) return <Navigate to="/" replace />;
  return (
    <LessonFlow
      key={`${unit.id}-${attempt}`}
      onRetry={() => setAttempt((n) => n + 1)}
      build={() => buildTestOut(unit.id, Math.random)}
    />
  );
}
