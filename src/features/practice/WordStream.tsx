import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import Alert from '@mui/material/Alert';
import { useRef, useState } from 'react';
import { copyTexts } from '../../learning/build';
import { numberPhrase } from '../../content/generate';
import { knownCharacters } from '../../learning/mastery';
import { TUNING } from '../../learning/tuning';
import type { Outcome } from '../../learning/types';
import { useStore } from '../../store/useStore';
import { Copy } from '../lesson/exercises';
import { Feedback } from '../lesson/Feedback';
import { awardNow, ModeFrame } from './ModeFrame';
import { useRecorder } from './useRecorder';

/** Two or three words at a time, so the gaps between words are practised too. */
function makeText(previous: string): string {
  const { save } = useStore.getState();
  const known = knownCharacters(save);
  if (known.includes('0') && Math.random() < 0.25) return numberPhrase(known, Math.random);
  const words = copyTexts(known, [], Math.max(1, ...save.course.passed), 12, Math.random);
  const pair = words.filter((w) => !previous.includes(w) && w.length < 9).slice(0, 2);
  return (pair.length ? pair : words.slice(0, 1)).join(' ');
}

export function WordStream({ storm = false }: { storm?: boolean }) {
  const [round, setRound] = useState(0);
  const [text, setText] = useState(() => makeText(''));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [level, setLevel] = useState(1);
  const [milestone, setMilestone] = useState<number | null>(null);
  const run = useRef({ wpm: 0, wanted: 0, right: 0 });
  const calm = useRef(0);
  const wpm = useStore((s) => s.save.difficulty.overallWpm);
  const [playedAt, setPlayedAt] = useState(wpm);
  const learned = useStore((s) => s.save.characters);
  const record = useRecorder(!storm);

  const answer = (o: Outcome) => {
    if (outcome) return;
    setOutcome(o);
    record(o);
    if (o.ok) awardNow(['word']);
    if (storm) {
      calm.current = o.accuracy >= 0.9 ? calm.current + 1 : 0;
      if (o.accuracy < 0.7) setLevel((l) => Math.max(1, l - 1));
      else if (calm.current >= 3) {
        calm.current = 0;
        setLevel((l) => Math.min(3, l + 1));
      }
      return;
    }
    // A measured passage: enough unseen characters at one speed, without replays.
    const r = run.current;
    if (r.wpm !== playedAt) Object.assign(r, { wpm: playedAt, wanted: 0, right: 0 });
    r.wanted += o.answers.length;
    r.right += o.accuracy * o.answers.length;
    if (r.wanted < TUNING.milestonePassageLength) return;
    if (r.right / r.wanted >= 0.9 && playedAt > useStore.getState().save.bests.wpm) {
      useStore.getState().update((s) => ({ ...s, bests: { ...s.bests, wpm: playedAt } }));
      awardNow();
      setMilestone(playedAt);
    }
    Object.assign(r, { wanted: 0, right: 0 });
  };

  const next = () => {
    setOutcome(null);
    setText(makeText(text));
    setPlayedAt(useStore.getState().save.difficulty.overallWpm);
    setRound((n) => n + 1);
  };

  return (
    <ModeFrame title={storm ? 'Storm' : 'Word stream'} status={storm ? `Static ${level} of 3` : `${wpm} WPM`}>
      {milestone && outcome && (
        <Alert icon={<EmojiEventsRounded />} severity="success" onClose={() => setMilestone(null)}>
          New best: {milestone} words per minute!
        </Alert>
      )}
      <Copy
        key={round}
        title="Copy what you hear"
        exercise={{ kind: 'copy', text }}
        known={Object.keys(learned)}
        outcome={outcome}
        onAnswer={answer}
        canReplay={storm}
        play={{ overallWpm: playedAt, staticLevel: storm ? level : 0 }}
      />
      {outcome && <Feedback outcome={outcome} extra={null} seed={round} onContinue={next} />}
    </ModeFrame>
  );
}
