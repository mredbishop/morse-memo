import AcUnitRounded from '@mui/icons-material/AcUnitRounded';
import BoltRounded from '@mui/icons-material/BoltRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import LocalFireDepartmentRounded from '@mui/icons-material/LocalFireDepartmentRounded';
import SpeedRounded from '@mui/icons-material/SpeedRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import { useEffect, type ReactNode } from 'react';
import { engine } from '../../audio/engine';
import { celebrate } from '../../components/celebrate';
import { Dit, type Mood } from '../../components/Dit';
import type { Milestone } from '../../learning/milestones';
import { labelOf } from '../../morse/code';
import { useStore } from '../../store/useStore';
import { useReducedMotion } from '../../theme/useAppearance';

export interface CompleteProps {
  title: string;
  message: string;
  mood?: Mood;
  xp: number;
  accuracy: number | null;
  medianMs?: number | null;
  streak: number;
  freezesUsed?: number;
  earned?: Milestone[];
  improved?: string[];
  returning?: string[];
  big?: boolean;
  good?: boolean;
  children: ReactNode;
}

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <Card sx={{ p: 1.5, textAlign: 'center', display: 'grid', justifyItems: 'center' }}>
      <Box sx={{ color: 'accentText', display: 'grid' }}>{icon}</Box>
      <Typography sx={{ fontFamily: 'h1.fontFamily', fontWeight: 600, fontSize: 24 }}>{value}</Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>
        {label}
      </Typography>
    </Card>
  );
}

const Characters = ({ title, list }: { title: string; list: string[] }) => (
  <Box>
    <Typography variant="h3" component="h2" sx={{ mb: 1 }}>
      {title}
    </Typography>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {list.map((c) => (
        <Chip key={c} label={labelOf(c)} sx={{ fontWeight: 800, fontSize: 16 }} />
      ))}
    </Box>
  </Box>
);

export function Complete(p: CompleteProps) {
  const reduced = useReducedMotion();
  const { good = true, big = false } = p;
  useEffect(() => {
    if (!good) return;
    engine.effect(big ? 'fanfare' : 'complete', useStore.getState().save.settings.effectsVolume);
    if (!reduced) celebrate(big);
  }, [big, good, reduced]);

  return (
    <Box
      component="main"
      sx={{
        maxWidth: 560,
        minHeight: '100dvh',
        mx: 'auto',
        px: 2,
        pt: 'calc(24px + env(safe-area-inset-top))',
        pb: 'calc(20px + env(safe-area-inset-bottom))',
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
      }}
    >
      <Box sx={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 1.5 }}>
        <Dit mood={p.mood ?? 'party'} size={104} />
        <Typography variant="h1">{p.title}</Typography>
        <Typography sx={{ color: 'text.secondary' }}>{p.message}</Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        <Stat icon={<BoltRounded />} value={`+${p.xp}`} label="XP" />
        <Stat icon={<LocalFireDepartmentRounded />} value={String(p.streak)} label="Day streak" />
        {p.accuracy !== null && (
          <Stat icon={<CheckCircleRounded />} value={`${Math.round(p.accuracy * 100)}%`} label="Accuracy" />
        )}
        {p.medianMs != null && (
          <Stat
            icon={<SpeedRounded />}
            value={`${(p.medianMs / 1000).toFixed(1)} s`}
            label="Typical response"
          />
        )}
      </Box>
      {!!p.freezesUsed && (
        <Alert severity="info" icon={<AcUnitRounded />}>
          Welcome back! {p.freezesUsed === 1 ? 'A streak freeze' : `${p.freezesUsed} streak freezes`} kept
          your streak afloat.
        </Alert>
      )}
      {p.earned?.map((x) => (
        <Card
          key={x.id}
          sx={{ p: 2, display: 'flex', gap: 2, alignItems: 'center', borderColor: 'secondary.main' }}
        >
          <EmojiEventsRounded sx={{ color: 'secondary.main', fontSize: 36 }} />
          <Box>
            <Typography variant="h3" component="p">
              {x.title}
            </Typography>
            <Typography sx={{ color: 'text.secondary' }}>New milestone</Typography>
          </Box>
        </Card>
      ))}
      {!!p.improved?.length && <Characters title="Getting stronger" list={p.improved} />}
      {!!p.returning?.length && <Characters title="Coming back for more" list={p.returning} />}
      <Box sx={{ mt: 'auto', display: 'grid', gap: 1.5 }}>{p.children}</Box>
    </Box>
  );
}
