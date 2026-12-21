import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import ShareRounded from '@mui/icons-material/ShareRounded';
import StopRounded from '@mui/icons-material/StopRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { useMorse } from '../../audio/useMorse';
import { Keyer } from '../../components/Keyer';
import { SignalLamp } from '../../components/SignalLamp';
import { TUNING } from '../../learning/tuning';
import { unsupportedIn } from '../../morse/code';
import { ModeFrame } from '../practice/ModeFrame';
import { useFreeKey } from '../practice/useFreeKey';
import { cleanMessage, messageLink } from './payload';

export function WriteMessage() {
  const [text, setText] = useState('');
  const [how, setHow] = useState<'type' | 'key'>('type');
  const [note, setNote] = useState<string | null>(null);
  const { play, playing, stop } = useMorse();
  const key = useFreeKey(TUNING.maxMessageLength);
  const bad = unsupportedIn(text);
  const message = cleanMessage(text);

  const keyed = key.tokens.filter((t) => t !== '�').join('');
  useEffect(() => {
    if (how === 'key') setText(keyed);
  }, [how, keyed]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(messageLink(message));
      setNote('Link copied. Send it to a friend!');
    } catch {
      setNote('Your browser blocked copying. Select the link below and copy it yourself.');
    }
  };
  const share = async () => {
    try {
      await navigator.share({
        title: 'A Morse message for you',
        text: 'Can you read this by ear?',
        url: messageLink(message),
      });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') await copy();
    }
  };

  return (
    <ModeFrame title="Message a friend" heading>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <Box sx={{ display: 'grid', placeItems: 'center' }}>
          <SignalLamp reveal size={80} />
        </Box>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={how}
          onChange={(_, v: 'type' | 'key' | null) => {
            if (v) {
              setHow(v);
              if (v === 'key') {
                key.reset();
                setText('');
              }
            }
          }}
          aria-label="How to write"
        >
          <ToggleButton value="type">Type it</ToggleButton>
          <ToggleButton value="key">Key it by hand</ToggleButton>
        </ToggleButtonGroup>
        <TextField
          label="Your message"
          multiline
          minRows={2}
          value={text}
          error={bad.length > 0}
          onChange={(e) => {
            setText(e.target.value);
            setNote(null);
          }}
          helperText={
            bad.length
              ? `Morse can’t send ${bad.join(' ')}, so that will be left out.`
              : `${text.length} of ${TUNING.maxMessageLength}`
          }
          slotProps={{ htmlInput: { maxLength: TUNING.maxMessageLength, readOnly: how === 'key' } }}
        />
        {how === 'key' && (
          <>
            <Keyer onPress={key.onPress} onRelease={key.onRelease} />
            <Button disabled={!key.tokens.length} onClick={key.reset}>
              Clear and start again
            </Button>
          </>
        )}
        <Button
          variant="outlined"
          disabled={!message}
          startIcon={playing ? <StopRounded /> : <PlayArrowRounded />}
          onClick={() => (playing ? stop() : void play(message, { overallWpm: 12 }))}
        >
          {playing ? 'Stop' : 'Listen first'}
        </Button>
        <Box
          sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'share' in navigator ? '1fr 1fr' : '1fr' }}
        >
          {'share' in navigator && (
            <Button
              variant="contained"
              disabled={!message}
              startIcon={<ShareRounded />}
              onClick={() => void share()}
            >
              Share
            </Button>
          )}
          <Button
            variant="contained"
            disabled={!message}
            startIcon={<ContentCopyRounded />}
            onClick={() => void copy()}
          >
            Copy link
          </Button>
        </Box>
        {note && (
          <Alert severity="info" role="status">
            {note}
          </Alert>
        )}
        {message && (
          <TextField
            label="Link"
            size="small"
            value={messageLink(message)}
            slotProps={{
              htmlInput: {
                readOnly: true,
                onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
              },
            }}
          />
        )}
        <Typography sx={{ color: 'text.secondary' }}>
          The message travels inside the link. It’s encoded, not encrypted, so anyone with the link can read
          it.
        </Typography>
      </Box>
    </ModeFrame>
  );
}
