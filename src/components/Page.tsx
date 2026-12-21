import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useEffect, type ReactNode } from 'react';
import { APP_NAME } from '../appName';

export function Page({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
    window.scrollTo(0, 0);
  }, [title]);
  return (
    <Box
      component="main"
      sx={{
        maxWidth: 720,
        mx: 'auto',
        px: 2,
        py: 2.5,
        display: 'grid',
        gap: 2.5,
        gridTemplateColumns: 'minmax(0, 1fr)',
      }}
    >
      <Box>
        <Typography variant="h1">{title}</Typography>
        {intro && <Typography sx={{ color: 'text.secondary', mt: 0.75 }}>{intro}</Typography>}
      </Box>
      {children}
    </Box>
  );
}
