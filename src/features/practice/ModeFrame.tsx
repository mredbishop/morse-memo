import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { award, type MilestoneEvent } from '../../learning/milestones';
import { markActive } from '../../learning/progress';
import { TUNING } from '../../learning/tuning';
import { useStore } from '../../store/useStore';
import { APP_NAME } from '../../appName';

export function awardNow(events: MilestoneEvent[] = []) {
  useStore.getState().update((s) => award(s, events, new Date()).save);
}

export function countToday() {
  useStore.getState().update((s) => award(markActive(s, new Date()), [], new Date()).save);
}

/** Full-screen practice layout. Three minutes on screen counts towards the streak. */
export function ModeFrame({
  title,
  status,
  heading = false,
  children,
}: {
  title: string;
  status?: ReactNode;
  children: ReactNode;
  /** Makes the title the page's main heading, for modes without one of their own. */
  heading?: boolean;
}) {
  const navigate = useNavigate();
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
    let spent = 0;
    const timer = setInterval(() => {
      if (document.hidden) return;
      spent += 1000;
      if (spent === TUNING.practiceSessionMs) countToday();
    }, 1000);
    return () => clearInterval(timer);
  }, [title]);
  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        maxWidth: 640,
        mx: 'auto',
        px: 2,
        display: 'flex',
        flexDirection: 'column',
        pt: 'calc(8px + env(safe-area-inset-top))',
        pb: 'calc(12px + env(safe-area-inset-bottom))',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <IconButton aria-label="Leave practice" onClick={() => navigate('/practice')} sx={{ ml: -1.5 }}>
          <CloseRounded />
        </IconButton>
        <Typography
          component={heading ? 'h1' : 'p'}
          sx={{ fontFamily: 'h1.fontFamily', fontWeight: 600, fontSize: 18, flex: 1 }}
        >
          {title}
        </Typography>
        <Typography component="div" sx={{ fontWeight: 800, color: 'text.secondary' }}>
          {status}
        </Typography>
      </Box>
      {children}
    </Box>
  );
}
