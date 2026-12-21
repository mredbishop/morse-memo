import { createTheme, type Theme } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    /** Amber that is readable as text on the background. */
    accentText: string;
    /** Darker lower edge of chunky surfaces. */
    edge: string;
    raised: string;
    glow: string;
  }
  interface PaletteOptions {
    accentText: string;
    edge: string;
    raised: string;
    glow: string;
  }
}

export const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
const DISPLAY = '"Fredoka Variable", "Nunito Variable", system-ui, sans-serif';
const INK = '#0B1B2B';

const colours = {
  night: {
    background: '#0B1B2B',
    surface: '#13293D',
    raised: '#1B3850',
    edge: '#081521',
    text: '#F4F1E8',
    muted: '#9DB4C6',
    accentText: '#FFC145',
    success: '#4FE0B5',
    error: '#FF7A6B',
    milestone: '#B69CFF',
    divider: '#2A4A64',
    glow: '#FFC14566',
  },
  day: {
    background: '#FFF6E5',
    surface: '#FFFFFF',
    raised: '#FFFFFF',
    edge: '#E3D2B0',
    text: '#12304A',
    muted: '#4F6679',
    accentText: '#8A5200',
    success: '#0B7261',
    error: '#B8321F',
    milestone: '#5B3FB8',
    divider: '#E3D2B0',
    glow: '#FFC145AA',
  },
};

function makeTheme(mode: 'night' | 'day', reduceMotion: boolean): Theme {
  const c = colours[mode];
  const night = mode === 'night';
  return createTheme({
    palette: {
      mode: night ? 'dark' : 'light',
      background: { default: c.background, paper: c.surface },
      text: { primary: c.text, secondary: c.muted },
      primary: { main: '#FFC145', dark: '#C98A10', light: '#FFD680', contrastText: INK },
      secondary: { main: c.milestone, contrastText: night ? INK : '#FFFFFF' },
      success: { main: c.success, contrastText: night ? INK : '#FFFFFF' },
      error: { main: c.error, contrastText: night ? INK : '#FFFFFF' },
      divider: c.divider,
      accentText: c.accentText,
      edge: c.edge,
      raised: c.raised,
      glow: c.glow,
    },
    shape: { borderRadius: 20 },
    typography: {
      fontFamily: '"Nunito Variable", system-ui, sans-serif',
      h1: { fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.9rem', lineHeight: 1.15 },
      h2: { fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.4rem', lineHeight: 1.2 },
      h3: { fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.1rem', lineHeight: 1.3 },
      button: { fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.05rem', textTransform: 'none' },
    },
    transitions: reduceMotion ? { create: () => 'none' } : {},
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { background: c.background },
          body: {
            background: 'transparent',
            minHeight: '100dvh',
            overflowX: 'hidden',
            WebkitTapHighlightColor: 'transparent',
          },
          ':focus-visible': { outline: `3px solid ${c.accentText}`, outlineOffset: 3 },
          ...(reduceMotion
            ? {
                '*, *::before, *::after': { animation: 'none !important', scrollBehavior: 'auto !important' },
              }
            : {}),
        },
      },
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { minHeight: 48, borderRadius: 16, paddingInline: 22 },
          contained: ({ ownerState, theme }) => {
            const edge =
              ownerState.color === 'primary' || !ownerState.color
                ? theme.palette.primary.dark
                : `color-mix(in srgb, ${theme.palette[ownerState.color as 'success']?.main ?? c.edge} 65%, black)`;
            return {
              boxShadow: `0 5px 0 ${edge}`,
              marginBottom: 5,
              transition: 'transform 80ms, box-shadow 80ms',
              '&:hover': { boxShadow: `0 5px 0 ${edge}`, filter: 'brightness(1.05)' },
              '&:active': { transform: 'translateY(4px)', boxShadow: `0 1px 0 ${edge}` },
              '&.Mui-disabled': { boxShadow: `0 5px 0 ${c.edge}`, color: c.muted, background: c.raised },
            };
          },
          outlined: {
            color: c.accentText,
            borderColor: c.divider,
            borderWidth: 2,
            '&:hover': { borderWidth: 2 },
          },
          text: { color: c.accentText },
        },
      },
      MuiIconButton: { styleOverrides: { root: { minWidth: 48, minHeight: 48 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { border: `2px solid ${c.divider}`, boxShadow: `0 5px 0 ${c.edge}` } },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            minHeight: 48,
            borderWidth: 2,
            color: c.text,
            '&.Mui-selected, &.Mui-selected:hover': { background: '#FFC145', color: INK },
          },
        },
      },
      MuiDialog: { styleOverrides: { paper: { margin: 16, width: 'calc(100% - 32px)' } } },
      MuiLinearProgress: { styleOverrides: { root: { height: 12, borderRadius: 6, background: c.divider } } },
      MuiBottomNavigationAction: {
        styleOverrides: { root: { minWidth: 0, color: c.muted, '&.Mui-selected': { color: c.accentText } } },
      },
    },
  });
}

const cache = new Map<string, Theme>();
export function themeFor(mode: 'night' | 'day', reduceMotion: boolean): Theme {
  const key = mode + reduceMotion;
  let theme = cache.get(key);
  if (!theme) cache.set(key, (theme = makeTheme(mode, reduceMotion)));
  return theme;
}
