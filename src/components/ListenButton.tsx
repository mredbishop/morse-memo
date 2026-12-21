import ReplayRounded from '@mui/icons-material/ReplayRounded';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import Button from '@mui/material/Button';
import type { PromptStatus } from '../audio/useMorse';

export function ListenButton({
  status,
  onClick,
  canReplay = true,
}: {
  status: PromptStatus;
  onClick: () => void;
  canReplay?: boolean;
}) {
  const waiting = status === 'blocked' || status === 'idle';
  if (!canReplay && !waiting) return null;
  return (
    <Button
      variant={status === 'blocked' ? 'contained' : 'outlined'}
      startIcon={waiting ? <VolumeUpRounded /> : <ReplayRounded />}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {waiting ? 'Tap to listen' : 'Play again'}
    </Button>
  );
}
