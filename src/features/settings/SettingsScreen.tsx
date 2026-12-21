import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import InstallMobileRounded from '@mui/icons-material/InstallMobileRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import UndoRounded from '@mui/icons-material/UndoRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Slider from '@mui/material/Slider';
import Snackbar from '@mui/material/Snackbar';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useMorse } from '../../audio/useMorse';
import { Page } from '../../components/Page';
import { TUNING } from '../../learning/tuning';
import { gaps } from '../../morse/timing';
import { isAppleMobile, isInstalled, useInstall } from '../../install';
import { backupName, makeBackup } from '../../store/backup';
import type { SaveData, Settings } from '../../store/schema';
import { useSave, useStore } from '../../store/useStore';
import { download } from './files';
import { RestoreBackup } from './RestoreBackup';
import { APP_NAME } from '../../appName';

const Section = ({ id, title, children }: { id?: string; title: string; children: ReactNode }) => (
  <Card
    component="section"
    id={id}
    sx={{ p: 2, display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)', scrollMarginTop: 16 }}
  >
    <Typography variant="h2">{title}</Typography>
    {children}
  </Card>
);

function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <Box>
      <Typography sx={{ fontWeight: 800, mb: 0.75 }}>{label}</Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={value}
        onChange={(_, v: T | null) => v !== null && onChange(v)}
        aria-label={label}
      >
        {options.map(([v, text]) => (
          <ToggleButton key={v} value={v} sx={{ px: 1, lineHeight: 1.2 }}>
            {text}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Typography sx={{ fontWeight: 800 }}>{label}</Typography>
        <Typography sx={{ color: 'text.secondary' }}>{format(value)}</Typography>
      </Box>
      <Box sx={{ px: 1.5 }}>
        <Slider
          aria-label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          getAriaValueText={format}
          onChange={(_, v) => onChange(v as number)}
        />
      </Box>
    </Box>
  );
}

const speeds = TUNING.overallSpeeds;
const gapAt = (overallWpm: number) =>
  `${gaps({ characterWpm: TUNING.characterWpm, overallWpm }).character.toFixed(2)} s`;

const percent = (v: number) => `${Math.round(v * 100)}%`;

export function SettingsScreen() {
  const save = useSave();
  const { settings, profile, difficulty } = save;
  const update = useStore((s) => s.update);
  const setSettings = useStore((s) => s.setSettings);
  const reset = useStore((s) => s.reset);
  const canUndo = useStore((s) => s.canUndoRestore);
  const undo = useStore((s) => s.undoRestore);
  const { play } = useMorse();
  const { canPrompt, install } = useInstall();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [note, setNote] = useState<string | null>(null);
  const [wantsFlash, setWantsFlash] = useState<Settings['signalMode'] | null>(null);
  const [resetting, setResetting] = useState(false);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView();
  }, [hash]);

  const setProfile = (patch: Partial<SaveData['profile']>) =>
    update((s) => ({ ...s, profile: { ...s.profile, ...patch } }));

  /** Choosing a gap by hand keeps it there, until the learner turns adjusting back on. */
  const setGaps = (overallWpm: number) =>
    update((s) => ({
      ...s,
      difficulty: { ...s.difficulty, overallWpm, climbs: 0, recent: [] },
      settings: { ...s.settings, autoGaps: false },
    }));

  const backUp = async (how: 'file' | 'copy') => {
    const now = new Date();
    const stamped = { ...save, lastBackupAt: now.toISOString() };
    const text = makeBackup(stamped, now);
    try {
      if (how === 'file') download(backupName(now), text);
      else await navigator.clipboard.writeText(text);
    } catch {
      setNote('Your browser blocked copying. Download a backup instead.');
      return;
    }
    update((s) => ({ ...s, lastBackupAt: now.toISOString() }));
    setNote(
      how === 'file'
        ? 'Backup downloaded. Keep it somewhere safe.'
        : 'Backup copied. Paste it somewhere safe.',
    );
  };

  return (
    <Page title="Settings">
      <Section id="backup" title="Backup and restore">
        <Typography>
          Your progress lives only in this browser. Clearing browser data erases it, and Safari can too after
          a week without a visit. A backup keeps it safe and moves it between devices.
        </Typography>
        <Typography sx={{ fontWeight: 800 }}>
          Last backup:{' '}
          {save.lastBackupAt
            ? new Date(save.lastBackupAt).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })
            : 'never'}
        </Typography>
        <Button variant="contained" startIcon={<DownloadRounded />} onClick={() => void backUp('file')}>
          Download backup
        </Button>
        <Button variant="outlined" startIcon={<ContentCopyRounded />} onClick={() => void backUp('copy')}>
          Copy backup text
        </Button>
        <RestoreBackup onRestored={() => setNote('Backup restored. Welcome back!')} />
        {canUndo && (
          <Button
            variant="outlined"
            startIcon={<UndoRounded />}
            onClick={() => setNote(undo() ? 'Restore undone.' : 'The earlier progress couldn’t be read.')}
          >
            Undo restore
          </Button>
        )}
      </Section>

      <Section id="install" title="On your home screen">
        {isInstalled() ? (
          <Typography>{APP_NAME} is installed and works offline.</Typography>
        ) : (
          <>
            <Typography>
              Install {APP_NAME} to open it like an app and practise without a connection.
            </Typography>
            {canPrompt && (
              <Button variant="contained" startIcon={<InstallMobileRounded />} onClick={() => void install()}>
                Install
              </Button>
            )}
            {!canPrompt &&
              (isAppleMobile() ? (
                <Alert severity="info">
                  In Safari, tap Share, then Add to Home Screen. The installed app keeps its own progress, so
                  make a backup here first and restore it there.
                </Alert>
              ) : (
                <Typography sx={{ color: 'text.secondary' }}>
                  Open your browser’s menu and choose Install or Add to Home screen.
                </Typography>
              ))}
          </>
        )}
      </Section>

      <Section title="Sound">
        <Range
          label="Volume"
          value={settings.volume}
          min={0}
          max={1}
          step={0.05}
          format={percent}
          onChange={(volume) => setSettings({ volume })}
        />
        <Range
          label="Pitch"
          value={settings.toneHz}
          min={400}
          max={900}
          step={10}
          format={(v) => `${v} Hz`}
          onChange={(toneHz) => setSettings({ toneHz })}
        />
        <Range
          label="Chimes and fanfares"
          value={settings.effectsVolume}
          min={0}
          max={1}
          step={0.05}
          format={percent}
          onChange={(effectsVolume) => setSettings({ effectsVolume })}
        />
        <Button variant="outlined" startIcon={<PlayArrowRounded />} onClick={() => void play('E T')}>
          Test sound
        </Button>
      </Section>

      <Section title="Learning">
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography sx={{ fontWeight: 800 }}>Gaps between letters</Typography>
            <Typography sx={{ color: 'text.secondary' }}>{gapAt(difficulty.overallWpm)}</Typography>
          </Box>
          <Box sx={{ px: 1.5 }}>
            <Slider
              aria-label="Gaps between letters"
              value={Math.max(
                0,
                speeds.findLastIndex((x) => x <= difficulty.overallWpm),
              )}
              min={0}
              max={speeds.length - 1}
              step={1}
              marks
              getAriaValueText={(v) => gapAt(speeds[v] ?? difficulty.overallWpm)}
              onChange={(_, v) => setGaps(speeds[v as number] ?? difficulty.overallWpm)}
            />
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', color: 'text.secondary', mt: -0.5 }}>
            <Typography variant="caption">Longer</Typography>
            <Typography variant="caption">Shorter</Typography>
          </Box>
          <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>
            For words and messages. The letters themselves always play at the same speed.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<PlayArrowRounded />} onClick={() => void play('TEN')}>
          Hear an example
        </Button>
        <FormControlLabel
          control={
            <Switch
              checked={settings.autoGaps}
              onChange={(e) => setSettings({ autoGaps: e.target.checked })}
            />
          }
          label="Adjust the gaps for me as I improve"
        />
        <Choice
          label="Daily goal"
          value={profile.dailyGoalXp}
          options={[
            [20, 'Gentle'],
            [40, 'Steady'],
            [60, 'Full sail'],
          ]}
          onChange={(dailyGoalXp) => setProfile({ dailyGoalXp })}
        />
        <TextField
          label="Your name"
          value={profile.name}
          onChange={(e) => setProfile({ name: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 40 } }}
        />
        <FormControlLabel
          control={
            <Switch
              checked={settings.relaxedTiming}
              onChange={(e) => setSettings({ relaxedTiming: e.target.checked })}
            />
          }
          label="Relaxed timing: pass on accuracy alone"
        />
      </Section>

      <Section title="Look and signals">
        <Choice
          label="Theme"
          value={settings.theme}
          options={[
            ['night', 'Night'],
            ['day', 'Day'],
            ['system', 'Match device'],
          ]}
          onChange={(theme) => setSettings({ theme })}
        />
        <Choice
          label="Signals"
          value={settings.signalMode}
          options={[
            ['sound', 'Sound'],
            ['sound+flash', 'Sound and lamp'],
            ['flash', 'Lamp only'],
          ]}
          onChange={(v) =>
            v === 'sound' || settings.signalMode !== 'sound'
              ? setSettings({ signalMode: v })
              : setWantsFlash(v)
          }
        />
        {'vibrate' in navigator && (
          <FormControlLabel
            control={
              <Switch
                checked={settings.vibration}
                onChange={(e) => setSettings({ vibration: e.target.checked })}
              />
            }
            label="Vibrate with each signal"
          />
        )}
        <FormControlLabel
          control={
            <Switch
              checked={settings.motion === 'reduced'}
              onChange={(e) => setSettings({ motion: e.target.checked ? 'reduced' : 'system' })}
            />
          }
          label="Reduce motion"
        />
      </Section>

      <Section title="Start again">
        <Typography>
          Erases everything on this device. Download a backup first if you might want it back.
        </Typography>
        <Button
          variant="outlined"
          color="error"
          onClick={() => {
            setTyped('');
            setResetting(true);
          }}
        >
          Reset progress
        </Button>
      </Section>

      <Dialog open={wantsFlash !== null} onClose={() => setWantsFlash(null)}>
        <DialogTitle>The lamp flashes quickly</DialogTitle>
        <DialogContent>
          It blinks several times a second while a signal plays. Don’t turn it on if you’re sensitive to
          flashing light.
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setWantsFlash(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              if (wantsFlash) setSettings({ signalMode: wantsFlash });
              setWantsFlash(null);
            }}
          >
            Turn on the lamp
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={resetting} onClose={() => setResetting(false)}>
        <DialogTitle>Erase all progress?</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <Typography>Your lessons, streak and milestones will be gone for good.</Typography>
          <Button variant="outlined" startIcon={<DownloadRounded />} onClick={() => void backUp('file')}>
            Download a backup first
          </Button>
          <TextField
            label="Type RESET to confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            slotProps={{ htmlInput: { autoComplete: 'off', autoCapitalize: 'characters' } }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setResetting(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={typed.trim().toUpperCase() !== 'RESET'}
            onClick={() => {
              reset();
              navigate('/welcome', { replace: true });
            }}
          >
            Erase everything
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={note !== null}
        autoHideDuration={6000}
        onClose={() => setNote(null)}
        message={note}
        sx={{ bottom: { xs: 'calc(88px + env(safe-area-inset-bottom))', md: 24 } }}
      />
    </Page>
  );
}
