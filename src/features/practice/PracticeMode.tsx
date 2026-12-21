import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { buildMixUps } from '../../learning/build';
import { useStore } from '../../store/useStore';
import { LessonFlow } from '../lesson/LessonFlow';
import { WriteMessage } from '../message/WriteMessage';
import { RadioRoom } from '../radio/RadioRoom';
import { MODES } from './modes';
import { SpeedRun } from './SpeedRun';
import { StraightKey } from './StraightKey';
import { WordStream } from './WordStream';

export function PracticeMode() {
  const { mode } = useParams();
  const navigate = useNavigate();
  const def = MODES.find((m) => m.id === mode);
  const [open] = useState(() => def?.open(useStore.getState().save) ?? false);
  if (!open) return <Navigate to="/practice" replace />;
  switch (mode) {
    case 'mixups':
      return <LessonFlow build={(s) => buildMixUps(s, Math.random)} onRetry={() => navigate(0)} />;
    case 'stream':
      return <WordStream key="stream" />;
    case 'storm':
      return <WordStream key="storm" storm />;
    case 'key':
      return <StraightKey />;
    case 'speed':
      return <SpeedRun />;
    case 'radio':
      return <RadioRoom />;
    default:
      return <WriteMessage />;
  }
}
