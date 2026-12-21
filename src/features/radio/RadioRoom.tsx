import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Dit } from '../../components/Dit';
import { radioCall, type RadioCall } from '../../content/generate';
import { between } from '../../learning/random';
import type { Outcome } from '../../learning/types';
import { useStore } from '../../store/useStore';
import { Copy, Send, type SendExtra } from '../lesson/exercises';
import { Feedback } from '../lesson/Feedback';
import { awardNow, countToday, ModeFrame } from '../practice/ModeFrame';
import { useRecorder } from '../practice/useRecorder';

const TITLES = ['Who’s calling?', 'What’s their name?', 'Where are they?'];

interface Contact extends RadioCall {
  toneHz: number;
  staticLevel: number;
}

function newContact(): Contact {
  const { settings } = useStore.getState().save;
  // Every station sounds a little different.
  const toneHz = Math.min(900, Math.max(400, settings.toneHz + between(-60, 60, Math.random)));
  return { ...radioCall(Math.random), toneHz, staticLevel: between(1, 2, Math.random) };
}

/** Copy a line, send R for "received", and the station carries on. */
export function RadioRoom() {
  const [contact, setContact] = useState(newContact);
  const [step, setStep] = useState(0);
  const [answered, setAnswered] = useState<{ outcome: Outcome; extra: SendExtra | null } | null>(null);
  const [clean, setClean] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const known = Object.keys(useStore((s) => s.save.characters));
  const record = useRecorder(false);
  const line = Math.floor(step / 2);
  const text = contact.lines[line];
  const sending = step % 2 === 1;

  const answer = (outcome: Outcome, extra?: SendExtra) => {
    if (answered) return;
    record(outcome);
    if (!sending && outcome.accuracy < 0.9) setClean(false);
    setAnswered({ outcome, extra: extra ?? null });
  };
  const next = () => {
    const tryAgain = sending && !answered?.outcome.ok;
    setAnswered(null);
    if (tryAgain) return setAttempt((n) => n + 1);
    if (step + 1 >= contact.lines.length * 2) {
      countToday();
      if (clean) awardNow(['radio']);
    }
    setStep(step + 1);
  };

  if (!text) {
    return (
      <ModeFrame title="Radio room">
        <Box
          sx={{
            flex: 1,
            display: 'grid',
            placeContent: 'center',
            justifyItems: 'center',
            gap: 2,
            textAlign: 'center',
          }}
        >
          <Dit mood="party" size={104} />
          <Typography variant="h1">Contact made!</Typography>
          <Typography>
            {contact.name} in {contact.place}, call sign {contact.call}, signs off with best regards.
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => {
              setContact(newContact());
              setStep(0);
              setClean(true);
            }}
          >
            Find another station
          </Button>
        </Box>
      </ModeFrame>
    );
  }

  return (
    <ModeFrame title="Radio room" status={`Line ${line + 1} of ${contact.lines.length}`}>
      {sending ? (
        <>
          <Typography sx={{ textAlign: 'center' }}>Tell them you got it. R means “received”.</Typography>
          <Send
            key={`${contact.call}${step}-${attempt}`}
            exercise={{ kind: 'send', char: 'R' }}
            known={known}
            outcome={answered?.outcome ?? null}
            onAnswer={answer}
          />
        </>
      ) : (
        <Copy
          key={`${contact.call}${step}`}
          title={TITLES[line] ?? 'Copy the line'}
          exercise={{ kind: 'copy', text }}
          known={known}
          outcome={answered?.outcome ?? null}
          onAnswer={answer}
          play={{ toneHz: contact.toneHz, staticLevel: contact.staticLevel, fading: true }}
        />
      )}
      {answered && (
        <Feedback
          key={`${step}-${attempt}`}
          outcome={answered.outcome}
          extra={answered.extra}
          seed={step}
          onContinue={next}
        />
      )}
    </ModeFrame>
  );
}
