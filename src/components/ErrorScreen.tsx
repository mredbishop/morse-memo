import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { DitSays } from './Dit';

export function ErrorScreen() {
  return (
    <Stack component="main" spacing={2} sx={{ maxWidth: 480, mx: 'auto', p: 3, pt: 8 }}>
      <Typography variant="h1">We hit a rock</Typography>
      <DitSays mood="missed">Something went wrong on this screen. Your saved progress is safe.</DitSays>
      <Button
        variant="contained"
        onClick={() => {
          window.location.hash = '#/';
          window.location.reload();
        }}
      >
        Back to the map
      </Button>
    </Stack>
  );
}
