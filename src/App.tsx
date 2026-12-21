import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { useCallback, useEffect, useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { SceneBackground } from './components/SceneBackground';
import { Splash } from './components/Splash';
import { router } from './routes';
import { themeFor } from './theme/theme';
import { useMode, useReducedMotion } from './theme/useAppearance';

export function App() {
  const [starting, setStarting] = useState(true);
  const started = useCallback(() => setStarting(false), []);
  const mode = useMode();
  const reduced = useReducedMotion();
  const theme = themeFor(mode, reduced);
  const colour = theme.palette.background.default;
  useEffect(() => {
    document.documentElement.style.background = colour;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour);
  }, [colour]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <SceneBackground />
      {/* The first screen loads behind the splash, but waits for it before making any sound. */}
      {starting ? <Splash onDone={started} /> : <RouterProvider router={router} />}
    </ThemeProvider>
  );
}
