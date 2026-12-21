import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useStore } from '../../store/useStore';
import { download } from './files';
import { RestoreBackup } from './RestoreBackup';
import { APP_NAME } from '../../appName';

/** Shown when saved progress can't be read. Nothing is overwritten until the learner decides. */
export function StorageTrouble() {
  const status = useStore((s) => s.loadStatus);
  const raw = useStore((s) => s.damagedRaw);
  const reset = useStore((s) => s.reset);
  const [sure, setSure] = useState(false);
  const open = status === 'damaged' || status === 'newer';
  return (
    <Dialog open={open}>
      <DialogTitle>
        {status === 'newer' ? 'Your progress needs a newer app' : 'Your saved progress is damaged'}
      </DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2 }}>
        <Typography>
          {status === 'newer'
            ? `It was saved by a newer version of ${APP_NAME}. Reload to update the app.`
            : 'We couldn’t read it. Nothing has been deleted or overwritten.'}
        </Typography>
        {status === 'newer' && (
          <Button variant="contained" onClick={() => window.location.reload()}>
            Reload
          </Button>
        )}
        <Button variant="outlined" onClick={() => raw && download('morse-memo-damaged-data.json', raw)}>
          Download the saved data
        </Button>
        <RestoreBackup
          onRestored={() => {
            window.location.hash = '#/';
          }}
        />
        {sure ? (
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Typography>This erases the unreadable data for good.</Typography>
            <Button
              variant="contained"
              color="error"
              onClick={() => {
                reset();
                setSure(false);
                window.location.hash = '#/welcome';
              }}
            >
              Erase it and start again
            </Button>
          </Box>
        ) : (
          <Button onClick={() => setSure(true)}>Start again</Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
