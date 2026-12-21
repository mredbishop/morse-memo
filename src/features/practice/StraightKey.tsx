import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Keyer } from '../../components/Keyer';
import { labelOf } from '../../morse/code';
import { MONO } from '../../theme/theme';
import { ModeFrame } from './ModeFrame';
import { useFreeKey } from './useFreeKey';

export const showToken = (t: string) => (t === '�' ? '·?·' : labelOf(t));

export function StraightKey() {
  const { tokens, onPress, onRelease, reset } = useFreeKey(200);
  return (
    <ModeFrame title="Straight key" heading>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, justifyContent: 'center' }}>
        <Typography sx={{ textAlign: 'center' }}>
          Send anything. Pause briefly between letters, and longer between words.
        </Typography>
        <Box
          role="log"
          aria-label="Decoded text"
          sx={(t) => ({
            minHeight: 160,
            p: 2,
            borderRadius: '20px',
            bgcolor: 'background.paper',
            border: `2px solid ${t.palette.divider}`,
            fontFamily: MONO,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 2,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
          })}
        >
          {tokens.map(showToken).join('') || (
            <Typography component="span" sx={{ color: 'text.secondary' }}>
              Your message appears here
            </Typography>
          )}
        </Box>
        <Button onClick={reset} disabled={!tokens.length}>
          Clear
        </Button>
      </Box>
      <Box sx={{ pb: 1.5 }}>
        <Keyer onPress={onPress} onRelease={onRelease} />
      </Box>
    </ModeFrame>
  );
}
