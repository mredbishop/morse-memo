import useMediaQuery from '@mui/material/useMediaQuery';
import { useSettings } from '../store/useStore';

const instant = { noSsr: true };

export function useReducedMotion() {
  const system = useMediaQuery('(prefers-reduced-motion: reduce)', instant);
  return useSettings().motion === 'reduced' || system;
}

export function useMode(): 'night' | 'day' {
  const light = useMediaQuery('(prefers-color-scheme: light)', instant);
  const { theme } = useSettings();
  return theme === 'system' ? (light ? 'day' : 'night') : theme;
}
