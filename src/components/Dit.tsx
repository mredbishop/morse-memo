import BedtimeRounded from '@mui/icons-material/BedtimeRounded';
import CelebrationRounded from '@mui/icons-material/CelebrationRounded';
import HearingRounded from '@mui/icons-material/HearingRounded';
import SentimentNeutralRounded from '@mui/icons-material/SentimentNeutralRounded';
import SentimentSatisfiedRounded from '@mui/icons-material/SentimentSatisfiedRounded';
import SentimentVerySatisfiedRounded from '@mui/icons-material/SentimentVerySatisfiedRounded';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import type { ReactNode } from 'react';

const FACES = {
  idle: SentimentSatisfiedRounded,
  listening: HearingRounded,
  happy: SentimentVerySatisfiedRounded,
  missed: SentimentNeutralRounded,
  party: CelebrationRounded,
  asleep: BedtimeRounded,
};

export type Mood = keyof typeof FACES;

/** Dit, the harbour lamp: an MUI face with a warm glow. */
export function Dit({ mood = 'idle', size = 72 }: { mood?: Mood; size?: number }) {
  const Face = FACES[mood];
  return (
    <Box
      aria-hidden
      sx={(t) => ({
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        color: '#0B1B2B',
        background: 'radial-gradient(circle at 35% 30%, #FFE3A3, #FFC145 55%, #E79F1C)',
        boxShadow: `0 0 ${size / 3}px ${size / 12}px ${t.palette.glow}`,
        ...(mood === 'happy' || mood === 'party'
          ? {
              animation: 'dit-hop 380ms cubic-bezier(.3,1.6,.5,1)',
              '@keyframes dit-hop': { '40%': { transform: 'translateY(-10px) scale(1.06)' } },
            }
          : {}),
      })}
    >
      <Face sx={{ fontSize: size * 0.72 }} />
    </Box>
  );
}

export function DitSays({ mood, children }: { mood?: Mood; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Dit {...(mood ? { mood } : {})} size={60} />
      <Paper
        elevation={0}
        sx={{
          p: 1.75,
          borderRadius: '20px 20px 20px 6px',
          flex: 1,
          bgcolor: 'raised',
          border: 2,
          borderColor: 'divider',
        }}
      >
        {children}
      </Paper>
    </Box>
  );
}
