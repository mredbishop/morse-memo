import AcUnitRounded from '@mui/icons-material/AcUnitRounded';
import BoltRounded from '@mui/icons-material/BoltRounded';
import CellTowerRounded from '@mui/icons-material/CellTowerRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import DirectionsBoatRounded from '@mui/icons-material/DirectionsBoatRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import HearingRounded from '@mui/icons-material/HearingRounded';
import LightRounded from '@mui/icons-material/LightRounded';
import LocalFireDepartmentRounded from '@mui/icons-material/LocalFireDepartmentRounded';
import LockRounded from '@mui/icons-material/LockRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import SailingRounded from '@mui/icons-material/SailingRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import TsunamiRounded from '@mui/icons-material/TsunamiRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { DitSays } from '../../components/Dit';
import { lessonsIn, lessonById, type LessonDefinition } from '../../content/lessons';
import { UNITS, type Unit } from '../../content/units';
import { daysBetween, localDay } from '../../learning/dates';
import { isLessonOpen, nextLesson } from '../../learning/progress';
import { dueCharacters } from '../../learning/review';
import { visibleStreak } from '../../learning/streak';
import { TUNING } from '../../learning/tuning';
import type { SaveData } from '../../store/schema';
import { useSave, useStore } from '../../store/useStore';

const STOPS = [
  LightRounded,
  DarkModeRounded,
  HearingRounded,
  ScheduleRounded,
  TsunamiRounded,
  SailingRounded,
  DirectionsBoatRounded,
  CellTowerRounded,
];

export function MapScreen() {
  const save = useSave();
  const { state } = useLocation() as { state: { lit?: number; locked?: boolean } | null };
  const today = localDay(new Date());
  const due = dueCharacters(save, today).length;
  const next = nextLesson(save);
  const nextDef = next ? lessonById(next) : undefined;
  const [lit] = useState(state?.lit);

  useEffect(() => {
    document.title = 'Morse Memo';
    if (!state?.lit) window.scrollTo(0, 0);
    // Forget one-off messages, so a refresh doesn't repeat them.
    if (state) window.history.replaceState({ ...window.history.state, usr: null }, '');
  }, [state]);

  return (
    <Box component="main" sx={{ maxWidth: 640, mx: 'auto', px: 2, pb: 3 }}>
      <TopBar save={save} today={today} />
      {lit && <Beam />}
      <Box sx={{ display: 'grid', gap: 2, mt: 2 }}>
        <Typography
          variant="h1"
          sx={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            overflow: 'hidden',
            clipPath: 'inset(50%)',
          }}
        >
          Harbour map
        </Typography>
        {state?.locked && (
          <Alert severity="info" icon={<LockRounded />}>
            That lesson opens once you finish the ones before it.
          </Alert>
        )}
        <DitSays mood={lit ? 'party' : 'idle'}>{greeting(save, lit, due, next)}</DitSays>
        {nextDef && (
          <Button
            component={Link}
            nativeButton={false}
            to={`/lesson/${nextDef.id}`}
            variant="contained"
            size="large"
            startIcon={<PlayArrowRounded />}
            sx={{ minHeight: 60, fontSize: '1.2rem' }}
          >
            {Object.keys(save.course.lessons).length ? 'Continue' : 'Start'}: {nextDef.title}
          </Button>
        )}
        {due > 0 && (
          <Card sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
            <ReplayRounded sx={{ color: 'accentText' }} />
            <Box sx={{ flex: 1 }}>
              <Typography variant="h3" component="h2">
                Daily review
              </Typography>
              <Typography sx={{ color: 'text.secondary' }}>
                {due} {due === 1 ? 'sound is' : 'sounds are'} ready
              </Typography>
            </Box>
            <Button component={Link} nativeButton={false} to="/review" variant="outlined">
              Review
            </Button>
          </Card>
        )}
        <BackupNudge save={save} today={today} />
      </Box>
      {UNITS.map((u) => (
        <UnitStop key={u.id} unit={u} save={save} next={next} justLit={lit === u.id} />
      ))}
    </Box>
  );
}

function greeting(save: SaveData, lit: number | undefined, due: number, next: string | null): string {
  const name = save.profile.name ? `, ${save.profile.name}` : '';
  if (lit) return 'Look at that glow! Ships can see us for miles.';
  if (Object.keys(save.course.lessons).length === 0)
    return `Welcome aboard${name}! The harbour’s dark. Shall we light it?`;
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
        mx: -2,
        px: 2,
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

function UnitStop({
  unit,
  save,
  next,
  justLit,
}: {
  unit: Unit;
  save: SaveData;
  next: string | null;
  justLit: boolean;
}) {
  const Icon = STOPS[unit.id - 1] ?? LightRounded;
  const passed = save.course.passed.includes(unit.id);
  const locked = unit.id > save.course.unlockedUnit;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (justLit) ref.current?.scrollIntoView({ block: 'center' });
  }, [justLit]);
  return (
    <Box component="section" aria-labelledby={`unit-${unit.id}`} sx={{ mt: 4 }} ref={ref}>
      <Card
        sx={(t) => ({
          p: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          ...(passed && {
            borderColor: 'primary.main',
            boxShadow: `0 5px 0 ${t.palette.primary.dark}, 0 0 28px ${t.palette.glow}`,
          }),
        })}
      >
        <Box
          sx={(t) => ({
            width: 60,
            height: 60,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            ...(passed
              ? {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  boxShadow: `0 0 20px ${t.palette.glow}`,
                }
              : {
                  bgcolor: 'raised',
                  color: locked ? 'text.secondary' : 'accentText',
                  border: `2px solid ${t.palette.divider}`,
                }),
          })}
        >
          <Icon sx={{ fontSize: 34 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h2" id={`unit-${unit.id}`}>
            {unit.name}
          </Typography>
          <Typography sx={{ color: 'text.secondary' }}>{passed ? 'Lamp lit' : unit.tagline}</Typography>
        </Box>
        {locked && <LockRounded sx={{ color: 'text.secondary' }} titleAccess="Locked" />}
      </Card>
      {!locked && <Trail lessons={lessonsIn(unit.id)} save={save} next={next} />}
      {!passed && (
        <Box sx={{ textAlign: 'center', mt: locked ? 1 : 0 }}>
          <Button component={Link} nativeButton={false} to={`/test-out/${unit.id}`} size="small">
            Know this already? Test out of unit {unit.id}
          </Button>
        </Box>
      )}
    </Box>
  );
}

const SWAY = [0, 26, 34, 14, -14, -34, -26, -6];

/** Lessons on a winding path down the screen. */
function Trail({
  lessons,
  save,
  next,
}: {
  lessons: LessonDefinition[];
  save: SaveData;
  next: string | null;
}) {
  return (
    <Box
      component="ol"
      sx={{ listStyle: 'none', m: 0, p: 0, py: 2.5, display: 'grid', gap: 2, justifyItems: 'center' }}
    >
      {lessons.map((l, i) => {
        const open = isLessonOpen(save, l.id);
        const done = !!save.course.lessons[l.id] || save.course.passed.includes(l.unit);
        const now = l.id === next;
        const Icon = !open
          ? LockRounded
          : done
            ? CheckCircleRounded
            : l.type === 'checkpoint'
              ? FlagRounded
              : l.type === 'story'
                ? MenuBookRounded
                : l.type === 'words'
                  ? HearingRounded
                  : StarRounded;
        const status = !open ? 'locked' : done ? 'done' : now ? 'up next' : 'open';
        return (
          <Box
            component="li"
            key={l.id}
            sx={{
              transform: `translateX(${SWAY[i % SWAY.length]}%)`,
              width: 170,
              display: 'grid',
              justifyItems: 'center',
              gap: 1,
            }}
          >
            <ButtonBase
              {...(open
                ? { component: Link, to: `/lesson/${l.id}`, nativeButton: false }
                : { disabled: true })}
              aria-label={`${l.title}, ${status}`}
              sx={(t) => ({
                width: 76,
                height: 70,
                borderRadius: '50%',
                border: 0,
                bgcolor: 'raised',
                color: 'text.secondary',
                boxShadow: `0 7px 0 ${t.palette.edge}`,
                '&:active': { transform: 'translateY(5px)', boxShadow: `0 2px 0 ${t.palette.edge}` },
                ...(open &&
                  !done && {
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    boxShadow: `0 7px 0 ${t.palette.primary.dark}`,
                  }),
                ...(done && {
                  bgcolor: 'success.main',
                  color: 'success.contrastText',
                  boxShadow: `0 7px 0 color-mix(in srgb, ${t.palette.success.main} 60%, black)`,
                }),
                ...(now && { outline: `4px solid ${t.palette.glow}`, outlineOffset: 6 }),
              })}
            >
              <Icon sx={{ fontSize: 34 }} />
            </ButtonBase>
            <Typography
              aria-hidden
              sx={{
                fontWeight: 800,
                fontSize: 15,
                whiteSpace: 'pre',
                color: open ? 'text.primary' : 'text.secondary',
              }}
            >
              {l.title}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
