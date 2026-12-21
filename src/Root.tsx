import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Snackbar from '@mui/material/Snackbar';
import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useStore } from './store/useStore';
import { APP_NAME } from './appName';

const StorageTrouble = lazy(async () => ({
  default: (await import('./features/settings/StorageTrouble')).StorageTrouble,
}));

/** App-wide notices that can appear over any screen. */
export function Root() {
  const {
    needRefresh: [updateReady, setUpdateReady],
    updateServiceWorker,
  } = useRegisterSW();
  const inLesson = useStore((s) => s.inLesson);
  const saving = useStore((s) => s.saving);
  const unreadable = useStore((s) => s.loadStatus === 'damaged' || s.loadStatus === 'newer');
  const changedElsewhere = useStore((s) => s.changedElsewhere);
  const reload = useStore((s) => s.reloadFromStorage);
  const { pathname } = useLocation();
  // An update never interrupts a lesson or a practice run.
  const busy = inLesson || pathname.startsWith('/practice/');

  return (
    <>
      {!saving && (
        <Alert
          severity="warning"
          variant="filled"
          sx={{
            borderRadius: 0,
            pt: 'max(6px, env(safe-area-inset-top))',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
          }}
        >
          Progress isn’t being saved. Your browser’s storage is full or blocked. Back up in Settings before
          you close this page.
        </Alert>
      )}
      <Outlet />
      {unreadable && (
        <Suspense>
          <StorageTrouble />
        </Suspense>
      )}
      <Dialog open={changedElsewhere}>
        <DialogTitle>{APP_NAME} is open in another tab</DialogTitle>
        <DialogContent>Your progress changed there. Reload it here to carry on safely.</DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            variant="contained"
            onClick={() => {
              reload();
              window.location.hash = '#/';
            }}
          >
            Reload progress
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={updateReady && !busy}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{ top: 'calc(12px + env(safe-area-inset-top))' }}
        message="A new version is ready"
        action={
          <>
            <Button size="small" onClick={() => void updateServiceWorker()} sx={{ color: 'inherit' }}>
              Update
            </Button>
            <Button size="small" onClick={() => setUpdateReady(false)} sx={{ color: 'inherit' }}>
              Later
            </Button>
          </>
        }
      />
    </>
  );
}
