import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import StopRounded from '@mui/icons-material/StopRounded';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMorse } from '../../audio/useMorse';
import { DitSays } from '../../components/Dit';
import { Page } from '../../components/Page';
import { SignalLamp } from '../../components/SignalLamp';
import { gradeCopy } from '../../learning/grading';
import { labelOf, tokenize } from '../../morse/code';
import { useStore } from '../../store/useStore';
import { MONO } from '../../theme/theme';
import { Decoded } from '../lesson/Feedback';
import { decodeMessage } from './payload';
import { APP_NAME } from '../../appName';

export function ReadMessage() {
  const { payload = '' } = useParams();
  const message = decodeMessage(payload);
  const [guess, setGuess] = useState('');
  const [result, setResult] = useState<string[] | null>(null);
  const [shown, setShown] = useState(false);
  const [speed, setSpeed] = useState(8);
  const { play, playing, stop } = useMorse();
  const onboarded = useStore((s) => s.save.profile.onboarded);

  if (!message) {
    return (
      <Page title="Lost at sea">
        <DitSays mood="missed">
          This message link is broken or incomplete. Ask your friend to send it again.
        </DitSays>
        <Button component={Link} nativeButton={false} to="/" variant="contained">
          Go to {APP_NAME}
        </Button>
      </Page>
    );
  }

  const tokens = tokenize(message);
  const right = result && gradeCopy({ kind: 'copy', text: message }, tokens, result);
  return (
    <Page title="A signal for you">
      <DitSays mood={right?.ok ? 'party' : 'idle'}>
        {right?.ok
          ? 'Every letter right. Splendid ears!'
          : 'Someone sent you a message in Morse code. Have a listen!'}
      </DitSays>
      <Card sx={{ p: 2.5, display: 'grid', gap: 2, justifyItems: 'center' }}>
        <SignalLamp reveal={shown || !!right} />
        <Button
          variant="contained"
          size="large"
          fullWidth
          startIcon={playing ? <StopRounded /> : <PlayArrowRounded />}
          onClick={() => (playing ? stop() : void play(message, { overallWpm: speed }))}
        >
          {playing ? 'Stop' : 'Play the message'}
        </Button>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={speed}
          onChange={(_, v: number | null) => v && setSpeed(v)}
          aria-label="Speed"
        >
          <ToggleButton value={5}>Slow</ToggleButton>
          <ToggleButton value={8}>Medium</ToggleButton>
          <ToggleButton value={15}>Fast</ToggleButton>
        </ToggleButtonGroup>
      </Card>
      {!right && !shown && (
        <>
          <TextField
            label="What did you hear?"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            slotProps={{
              htmlInput: {
                maxLength: 240,
                autoCapitalize: 'characters',
                autoComplete: 'off',
                spellCheck: false,
              },
            }}
          />
          <Button variant="outlined" disabled={!guess.trim()} onClick={() => setResult(tokenize(guess))}>
            Check
          </Button>
        </>
      )}
      {(right || shown) && (
        <Card sx={{ p: 2.5 }}>
          <Typography variant="h3" component="h2">
            {right ? `${Math.round(right.accuracy * 100)}% correct` : 'The message'}
          </Typography>
          <Typography
            component="p"
            data-testid="message"
            sx={{ fontFamily: MONO, fontSize: 24, fontWeight: 700, overflowWrap: 'anywhere', mt: 1 }}
          >
            {right ? <Decoded text={message} given={right.given} /> : tokens.map(labelOf).join('')}
          </Typography>
        </Card>
      )}
      {!shown && !right && <Button onClick={() => setShown(true)}>Reveal message</Button>}
      <Button
        component={Link}
        nativeButton={false}
        to={onboarded ? '/practice/message' : '/welcome'}
        variant={right || shown ? 'contained' : 'text'}
      >
        {onboarded ? 'Send one back' : 'Learn to read Morse by ear'}
      </Button>
    </Page>
  );
}
