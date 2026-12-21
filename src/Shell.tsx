import FitnessCenterRounded from '@mui/icons-material/FitnessCenterRounded';
import InsightsRounded from '@mui/icons-material/InsightsRounded';
import MapRounded from '@mui/icons-material/MapRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { Link, Outlet, useLocation } from 'react-router';

const TABS = [
  { to: '/', label: 'Map', Icon: MapRounded },
  { to: '/practice', label: 'Practice', Icon: FitnessCenterRounded },
  { to: '/codebook', label: 'Codebook', Icon: MenuBookRounded },
  { to: '/progress', label: 'Progress', Icon: InsightsRounded },
  { to: '/settings', label: 'Settings', Icon: SettingsRounded },
];

/** Bottom bar on phones; a side rail from 900 px. */
export function Shell() {
  const { pathname } = useLocation();
  return (
    <Box
      sx={{
        minHeight: '100dvh',
        pt: 'env(safe-area-inset-top)',
        pb: 'calc(84px + env(safe-area-inset-bottom))',
        pl: { md: '104px' },
        '@media (min-width: 900px)': { pb: 2 },
      }}
    >
      <Outlet />
      <Box
        component="nav"
        aria-label="Main"
        sx={(t) => ({
          position: 'fixed',
          zIndex: 10,
          bgcolor: 'background.paper',
          display: 'flex',
          left: 0,
          right: 0,
          bottom: 0,
          borderTop: `2px solid ${t.palette.divider}`,
          pb: 'env(safe-area-inset-bottom)',
          px: 0.5,
          [t.breakpoints.up('md')]: {
            right: 'auto',
            top: 0,
            width: 104,
            flexDirection: 'column',
            gap: 1,
            px: 1,
            pt: 3,
            borderTop: 0,
            borderRight: `2px solid ${t.palette.divider}`,
          },
        })}
      >
        {TABS.map(({ to, label, Icon }) => {
          const selected = pathname === to;
          return (
            <ButtonBase
              key={to}
              component={Link}
              to={to}
              nativeButton={false}
              aria-current={selected ? 'page' : undefined}
              sx={(t) => ({
                flex: 1,
                minWidth: 0,
                flexDirection: 'column',
                gap: 0.25,
                py: 1,
                minHeight: 64,
                fontSize: 12,
                fontWeight: 700,
                color: selected ? 'accentText' : 'text.secondary',
                [t.breakpoints.up('md')]: { flex: 'none' },
              })}
            >
              <Box
                sx={{
                  px: 2,
                  py: 0.25,
                  borderRadius: 4,
                  display: 'grid',
                  ...(selected && { bgcolor: 'primary.main', color: 'primary.contrastText' }),
                }}
              >
                <Icon />
              </Box>
              {label}
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
