import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { useEffect } from 'react';
import { RouterProvider } from 'react-router/dom';
import { SceneBackground } from './components/SceneBackground';
import { router } from './routes';
import { themeFor } from './theme/theme';
import { useMode, useReducedMotion } from './theme/useAppearance';

export function App() {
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
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
