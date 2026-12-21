import AcUnitRounded from '@mui/icons-material/AcUnitRounded';
import BoltRounded from '@mui/icons-material/BoltRounded';
import LightRounded from '@mui/icons-material/LightRounded';
import LocalFireDepartmentRounded from '@mui/icons-material/LocalFireDepartmentRounded';
import LockRounded from '@mui/icons-material/LockRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { DitSays } from '../../components/Dit';
import { lessonById } from '../../content/lessons';
import { charactersIn, type Unit } from '../../content/units';
import { daysBetween, localDay } from '../../learning/dates';
import { nextLesson } from '../../learning/progress';
import { dueCharacters } from '../../learning/review';
import { visibleStreak } from '../../learning/streak';
import { TUNING } from '../../learning/tuning';
import { labelOf } from '../../morse/code';
import type { SaveData } from '../../store/schema';
import { useSave, useStore } from '../../store/useStore';
import { Board, STOPS } from './Board';

interface Arrival {
  lit?: number;
  locked?: boolean;
  from?: string;
}

export function MapScreen() {
  const save = useSave();
  const { state } = useLocation() as { state: Arrival | null };
  const today = localDay(new Date());
  const due = dueCharacters(save, today).length;
  const next = nextLesson(save);
  const nextDef = next ? lessonById(next) : undefined;
  const [arrival] = useState(state);
  const [unit, setUnit] = useState<Unit | null>(null);
  const lit = arrival?.lit;

  useEffect(() => {
    document.title = 'Morse Memo';
    // Forget one-off messages, so a refresh doesn't repeat them.
    if (state) window.history.replaceState({ ...window.history.state, usr: null }, '');
  }, [state]);

  return (
    <Box component="main" sx={{ maxWidth: 780, mx: 'auto', px: 1, pb: '110px' }}>
      <TopBar save={save} today={today} />
      {lit && <Beam />}
      <Typography
        variant="h1"
        sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}
      >
        Harbour map
      </Typography>
      <Box sx={{ mt: 2 }}>
        <Board save={save} lit={lit} from={arrival?.from} onUnit={setUnit} />
      </Box>
      <Box sx={{ mt: 3, px: 1 }}>
        <DitSays>{greeting(save, due, next)}</DitSays>
      </Box>

      <Box
        sx={(t) => ({
          position: 'fixed',
          zIndex: 6,
          left: 0,
          right: 0,
          bottom: 'calc(66px + env(safe-area-inset-bottom))',
          px: 1.5,
          pt: 1.25,
          pb: 1,
          bgcolor: 'background.default',
          borderTop: `2px solid ${t.palette.divider}`,
          [t.breakpoints.up('md')]: { left: 104, bottom: 0 },
        })}
      >
        <Box sx={{ maxWidth: 640, mx: 'auto', display: 'grid', gap: 1.25 }}>
          {lit && (
            <Alert severity="success" icon={<LightRounded />}>
              Look at that glow! Ships can see us for miles.
            </Alert>
          )}
          {arrival?.locked && (
            <Alert severity="info" icon={<LockRounded />}>
              That lesson opens once you finish the ones before it.
            </Alert>
          )}
          <BackupNudge save={save} today={today} />
          <Box sx={{ display: 'flex', gap: 1.25 }}>
            <Button
              component={Link}
              nativeButton={false}
              to={nextDef ? `/lesson/${nextDef.id}` : '/practice'}
              variant="contained"
              startIcon={<PlayArrowRounded />}
              sx={{ flex: 1, minHeight: 54, px: 1.5 }}
            >
              {nextDef
                ? `${Object.keys(save.course.lessons).length ? 'Continue' : 'Start'}: ${nextDef.title}`
                : 'Keep practising'}
            </Button>
            {due > 0 && (
              <Button
                component={Link}
                nativeButton={false}
                to="/review"
                variant="outlined"
                aria-label={`Review: ${due} ${due === 1 ? 'sound is' : 'sounds are'} ready`}
                sx={{ minHeight: 54, px: 1.5, mb: '5px' }}
              >
                Review {due}
              </Button>
            )}
          </Box>
        </Box>
      </Box>

      {unit && <UnitDialog unit={unit} save={save} onClose={() => setUnit(null)} />}
    </Box>
  );
}

function UnitDialog({ unit, save, onClose }: { unit: Unit; save: SaveData; onClose: () => void }) {
  const passed = save.course.passed.includes(unit.id);
  const Icon = STOPS[unit.id - 1] ?? LightRounded;
  return (
    <Dialog open onClose={onClose} aria-labelledby="unit-title">
      <DialogTitle id="unit-title" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Icon sx={{ color: 'accentText', fontSize: 34 }} />
        {unit.name}
      </DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
        <Typography>{unit.tagline}.</Typography>
        <Typography sx={{ fontWeight: 800 }}>
          Unit {unit.id} teaches {charactersIn(unit).map(labelOf).join(' ')}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          {passed
            ? 'The lamp here is lit. Replay any of its squares whenever you like.'
            : 'Know this already? Pass one test covering everything up to here and move straight on.'}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose}>Close</Button>
        {!passed && (
          <Button component={Link} nativeButton={false} to={`/test-out/${unit.id}`} variant="contained">
            Test out of this unit
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function greeting(save: SaveData, due: number, next: string | null): string {
  const name = save.profile.name ? `, ${save.profile.name}` : '';
  if (Object.keys(save.course.lessons).length === 0)
    return `Welcome aboard${name}! The harbour’s dark. Let’s climb the board and light it.`;
  if (!next) return `The whole harbour’s aglow${name}. Fancy a turn in the radio room?`;
  if (due > 0) return `Ahoy${name}! A few sounds are due a polish.`;
  return `Ahoy${name}! Calm seas and clear signals today.`;
}

function TopBar({ save, today }: { save: SaveData; today: string }) {
  const goal = save.profile.dailyGoalXp;
  const earned = save.xp.byDay[today] ?? 0;
  const streak = visibleStreak(save.streak, today);
  const item = { display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 800, fontSize: 18 } as const;
  return (
    <Box
      sx={(t) => ({
        position: 'sticky',
        top: 0,
        zIndex: 5,
        mx: -1,
        px: 1.5,
        py: 1.25,
        bgcolor: 'background.default',
        borderBottom: `2px solid ${t.palette.divider}`,
        display: 'grid',
        gridTemplateColumns: 'auto auto 1fr',
        gap: 2,
        alignItems: 'center',
      })}
    >
      <Box sx={item} role="img" aria-label={`${streak} day streak`}>
        <LocalFireDepartmentRounded sx={{ color: streak ? 'error.main' : 'text.secondary' }} />
        {streak}
      </Box>
      <Box sx={item} role="img" aria-label={`${save.streak.freezes} streak freezes`}>
        <AcUnitRounded sx={{ color: 'secondary.main' }} />
        {save.streak.freezes}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <BoltRounded sx={{ color: 'accentText' }} />
        <LinearProgress
          variant="determinate"
          value={Math.min(100, (earned / goal) * 100)}
          aria-label="Daily goal"
          sx={{ flex: 1 }}
        />
        <Typography sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
          {earned}/{goal} XP
        </Typography>
      </Box>
    </Box>
  );
}

/** A beam sweeps the screen when a stop is lit. */
const Beam = () => (
  <Box
    aria-hidden
    sx={{
      position: 'fixed',
      inset: '-50%',
      zIndex: 4,
      pointerEvents: 'none',
      opacity: 0,
      background:
        'conic-gradient(from 0deg at 50% 60%, transparent 0 40deg, #FFC14566 60deg, transparent 80deg)',
      animation: 'sweep 1.8s ease-in-out 1',
      '@keyframes sweep': {
        '0%': { opacity: 0, transform: 'rotate(-90deg)' },
        '30%': { opacity: 1 },
        '100%': { opacity: 0, transform: 'rotate(150deg)' },
      },
    }}
  />
);

function BackupNudge({ save, today }: { save: SaveData; today: string }) {
  const update = useStore((s) => s.update);
  const last = [save.lastBackupAt, save.backupNudgeAt]
    .filter((x) => x !== null)
    .sort()
    .at(-1);
  const since = last ? localDay(new Date(last)) : null;
  const activeDays = Object.keys(save.xp.byDay).filter((d) => !since || d > since).length;
  const wanted = since
    ? activeDays >= TUNING.backupReminderDays && daysBetween(since, today) > 0
    : save.course.passed.length > 0;
  if (!wanted) return null;
  return (
    <Alert
      severity="info"
      action={
        <Button
          size="small"
          onClick={() => update((s) => ({ ...s, backupNudgeAt: new Date().toISOString() }))}
        >
          Later
        </Button>
      }
    >
      Your progress lives only on this device.{' '}
      <Link to="/settings#backup" style={{ color: 'inherit', fontWeight: 800 }}>
        Make a backup
      </Link>
    </Alert>
  );
}
