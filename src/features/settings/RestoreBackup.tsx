import UploadFileRounded from '@mui/icons-material/UploadFileRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRef, useState } from 'react';
import { localDay } from '../../learning/dates';
import { visibleStreak } from '../../learning/streak';
import { MAX_BACKUP_BYTES, readBackup } from '../../store/backup';
import type { SaveData } from '../../store/schema';
import { useStore } from '../../store/useStore';
import { APP_NAME } from '../../appName';

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Choose, drop or paste a backup, compare it, then restore. */
export function RestoreBackup({ onRestored }: { onRestored: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{ save: SaveData; exportedAt: string } | null>(null);
  const [over, setOver] = useState(false);
  const current = useStore((s) => s.save);
  const restore = useStore((s) => s.restore);

  const check = (value: string) => {
    const r = readBackup(value);
    setError(r.ok ? null : r.message);
    setFound(r.ok ? r : null);
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES)
      return setError(`That file is too big to be a backup from ${APP_NAME}.`);
    try {
      check(await file.text());
    } catch {
      setError('That file couldn’t be opened. Try choosing it again.');
    }
  };
  const confirm = () => {
    if (!found) return;
    // A restored backup shouldn't send anyone back through the welcome screens.
    const save = { ...found.save, profile: { ...found.save.profile, onboarded: true } };
    if (restore(save)) onRestored();
    else
      setError('There isn’t enough browser storage to restore safely. Your current progress is unchanged.');
    setFound(null);
  };

  const rows = (s: SaveData, when: string) => [
    ['Date', when],
    ['Unit reached', String(s.course.unlockedUnit)],
    ['Characters', String(Object.keys(s.characters).length)],
    ['Total XP', s.xp.total.toLocaleString('en-GB')],
    ['Streak', String(visibleStreak(s.streak, localDay(new Date())))],
  ];

  return (
    <Box
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void open(e.dataTransfer.files[0]);
      }}
      sx={(t) => ({
        width: '100%',
        display: 'grid',
        gap: 1.5,
        borderRadius: '20px',
        ...(over && { outline: `3px dashed ${t.palette.primary.main}`, outlineOffset: 6 }),
      })}
    >
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        data-testid="backup-file"
        onChange={(e) => {
          void open(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Button variant="outlined" startIcon={<UploadFileRounded />} onClick={() => input.current?.click()}>
        Choose a backup file
      </Button>
      {pasting ? (
        <>
          <TextField
            label="Paste your backup text"
            multiline
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button variant="outlined" disabled={!text.trim()} onClick={() => check(text)}>
            Check backup
          </Button>
        </>
      ) : (
        <Button onClick={() => setPasting(true)}>Paste backup text instead</Button>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      <Dialog open={!!found} onClose={() => setFound(null)}>
        <DialogTitle>Replace your progress?</DialogTitle>
        <DialogContent>
          <Typography>The backup replaces what’s on this device. You can undo it in Settings.</Typography>
          {found && (
            <Box
              component="table"
              sx={{
                width: '100%',
                mt: 2,
                borderCollapse: 'collapse',
                '& th, & td': { py: 0.75, textAlign: 'left' },
              }}
            >
              <thead>
                <tr>
                  <td />
                  <th>Now</th>
                  <th>Backup</th>
                </tr>
              </thead>
              <tbody>
                {rows(current, 'Today').map(([label, now], i) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{now}</td>
                    <td>{rows(found.save, date(found.exportedAt))[i]?.[1]}</td>
                  </tr>
                ))}
              </tbody>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFound(null)}>Cancel</Button>
          <Button variant="contained" onClick={confirm}>
            Restore backup
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
