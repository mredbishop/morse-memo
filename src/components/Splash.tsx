import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useEffect } from 'react';
import { Dit } from './Dit';
import { APP_NAME } from '../appName';

/** Keeps the last two words together, so a longer name breaks in a sensible place. */
const TITLE = APP_NAME.replace(/ (?=\S+$)/, '\u00a0');

export const SPLASH_MS = 3000;

/** The app's name for a few seconds at start. A tap or key press skips it. */
export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, SPLASH_MS);
    window.addEventListener('keydown', onDone);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onDone);
    };
  }, [onDone]);

  return (
    <Box
      component="main"
      data-testid="splash"
      onClick={onDone}
      sx={{
        minHeight: '100dvh',
        px: 3,
        display: 'grid',
        placeContent: 'center',
        justifyItems: 'center',
        gap: 2,
        textAlign: 'center',
        cursor: 'pointer',
        animation: `splash-out 300ms ease-in ${SPLASH_MS - 300}ms forwards`,
        '@keyframes splash-out': { to: { opacity: 0 } },
        '@keyframes splash-light': {
          from: { filter: 'grayscale(1) brightness(0.45)', transform: 'scale(0.85)' },
          to: { filter: 'none', transform: 'none' },
        },
        '@keyframes splash-rise': { from: { opacity: 0, transform: 'translateY(16px)' } },
        '@keyframes splash-fill': { from: { transform: 'scaleX(0)' } },
      }}
    >
      <Box sx={{ mb: 2, animation: 'splash-light 900ms cubic-bezier(.3,1.5,.5,1) 200ms backwards' }}>
        <Dit size={136} />
      </Box>
      <Typography
        variant="h1"
        sx={{ fontSize: '2.6rem', maxWidth: 320, animation: 'splash-rise 500ms ease-out 500ms backwards' }}
      >
        {TITLE}
      </Typography>
      <Typography
        sx={{
          fontSize: 18,
          color: 'text.secondary',
          animation: 'splash-rise 500ms ease-out 800ms backwards',
        }}
      >
        Learn Morse code by ear
      </Typography>
      <Box
        aria-hidden
        sx={{ width: 180, height: 10, mt: 2, borderRadius: 5, overflow: 'hidden', bgcolor: 'divider' }}
      >
        <Box
          sx={{
            height: 1,
            borderRadius: 5,
            bgcolor: 'primary.main',
            transformOrigin: 'left',
            animation: `splash-fill ${SPLASH_MS - 400}ms ease-in-out`,
          }}
        />
      </Box>
    </Box>
  );
}
