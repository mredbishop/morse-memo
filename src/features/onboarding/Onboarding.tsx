import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMorse } from '../../audio/useMorse';
import { Dit } from '../../components/Dit';
import { useStore } from '../../store/useStore';
import { RestoreBackup } from '../settings/RestoreBackup';
import { APP_NAME } from '../../appName';

type Goal = 20 | 40 | 60;

export function Onboarding() {
  const [step, setStep] = useState<'hello' | 'sound' | 'goal' | 'restore'>('hello');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState<Goal>(40);
  const [heard, setHeard] = useState(false);
  const { play, playing } = useMorse();
  const navigate = useNavigate();
  const update = useStore((s) => s.update);
  const setSettings = useStore((s) => s.setSettings);

  useEffect(() => {
    document.title = `Welcome · ${APP_NAME}`;
  }, []);

  const start = (to: string) => {
    update((s) => ({ ...s, profile: { name: name.trim(), dailyGoalXp: goal, onboarded: true } }));
    navigate(to, { replace: true });
  };

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        maxWidth: 480,
        mx: 'auto',
        px: 2.5,
        pt: 'calc(32px + env(safe-area-inset-top))',
        pb: 'calc(20px + env(safe-area-inset-bottom))',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2.5,
          textAlign: 'center',
        }}
      >
        {step === 'hello' && (
          <>
            <Dit mood="happy" size={128} />
            <Typography variant="h1" sx={{ fontSize: '2.4rem' }}>
              {APP_NAME}
            </Typography>
            <Typography sx={{ fontSize: 18 }}>
              I’m Dit, keeper of a very dark harbour. Learn to signal by ear, a few minutes a day, and we’ll
              light it up together.
            </Typography>
          </>
        )}
        {step === 'sound' && (
          <>
            <Dit mood="listening" size={104} />
            <Typography variant="h1">Can you hear me?</Typography>
            <Typography>Morse is a sound, not a chart, so turn your volume up.</Typography>
            <Button
              variant="outlined"
              size="large"
              startIcon={<VolumeUpRounded />}
              disabled={playing}
              onClick={async () => {
                if (await play('E T', { overallWpm: 10, silent: false })) setHeard(true);
              }}
            >
              Play a test sound
            </Button>
            <Typography sx={{ color: 'text.secondary' }}>
              Nothing? Check your phone isn’t on silent. Bluetooth headphones work, but can lag when you send.
            </Typography>
          </>
        )}
        {step === 'goal' && (
          <>
            <Dit size={88} />
            <Typography variant="h1">Pick a daily goal</Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={goal}
              onChange={(_, v: Goal | null) => v && setGoal(v)}
              aria-label="Daily goal"
            >
              {(
                [
                  [20, 'Gentle'],
                  [40, 'Steady'],
                  [60, 'Full sail'],
                ] as const
              ).map(([v, label]) => (
                <ToggleButton key={v} value={v} sx={{ display: 'grid', py: 1.5 }}>
                  <b>{label}</b>
                  <span>{v} XP</span>
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <TextField
              label="Your name (optional)"
              fullWidth
              value={name}
              onChange={(e) => setName(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 40, autoComplete: 'given-name' } }}
            />
          </>
        )}
        {step === 'restore' && (
          <>
            <Typography variant="h1">Welcome back</Typography>
            <RestoreBackup onRestored={() => navigate('/', { replace: true })} />
          </>
        )}
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5 }}>
        {step === 'hello' && (
          <>
            <Button variant="contained" size="large" onClick={() => setStep('sound')}>
              Let’s go
            </Button>
            <Button onClick={() => setStep('restore')}>I have a backup</Button>
          </>
        )}
        {step === 'sound' && (
          <>
            <Button variant="contained" size="large" onClick={() => setStep('goal')}>
              {heard ? 'I heard it' : 'Continue'}
            </Button>
            <Button
              onClick={() => {
                setSettings({ signalMode: 'sound+flash' });
                setStep('goal');
              }}
            >
              I’d rather see a flashing lamp too
            </Button>
            <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
              The lamp flashes quickly. Avoid it if you’re sensitive to flashing light.
            </Typography>
          </>
        )}
        {step === 'goal' && (
          <>
            <Button variant="contained" size="large" onClick={() => start('/lesson/u1-pair1')}>
              Learn my first letters
            </Button>
            <Button onClick={() => start('/')}>I know some Morse already</Button>
          </>
        )}
        {step === 'restore' && <Button onClick={() => setStep('hello')}>Back</Button>}
      </Box>
    </Box>
  );
}
