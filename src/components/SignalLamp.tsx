import LightRounded from '@mui/icons-material/LightRounded';
import Box from '@mui/material/Box';
import { useRef } from 'react';
import { useBlink } from '../audio/useBlink';
import { useSettings } from '../store/useStore';
import { useReducedMotion } from '../theme/useAppearance';

/** The harbour lamp. It only blinks the rhythm when `reveal` is set, or in flash mode. */
export function SignalLamp({ reveal = false, size = 96 }: { reveal?: boolean; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const flash = useSettings().signalMode !== 'sound';
  const reduced = useReducedMotion();
  useBlink(ref, reveal || flash, reduced && !flash);
  return (
    <Box
      ref={ref}
      data-lit="false"
      data-testid="lamp"
      aria-hidden
      sx={(t) => ({
        // Kept small on purpose: fast flashing is only safe over a small area.
        width: Math.min(96, size),
        height: Math.min(96, size),
        borderRadius: '50%',
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        color: 'text.secondary',
        bgcolor: 'raised',
        border: `4px solid ${t.palette.divider}`,
        '&[data-lit="true"]': {
          color: '#0B1B2B',
          bgcolor: 'primary.main',
          borderColor: 'primary.light',
          boxShadow: `0 0 28px 6px ${t.palette.glow}`,
        },
      })}
    >
      <LightRounded sx={{ fontSize: Math.min(96, size) * 0.5 }} />
    </Box>
  );
}
