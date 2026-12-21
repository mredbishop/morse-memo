import Box from '@mui/material/Box';

/** Night Harbour scenery, made only of CSS gradients. */
export function SceneBackground() {
  return (
    <Box
      aria-hidden
      sx={(t) => {
        const night = t.palette.mode === 'dark';
        const star = (x: number, y: number, r = 1) =>
          `radial-gradient(circle at ${x}% ${y}%, #ffffff80 ${r}px, transparent ${r + 0.8}px)`;
        const wave = (colour: string) =>
          `radial-gradient(ellipse 60px 26px at 60px 0, transparent 97%, ${colour} 100%)`;
        return {
          position: 'fixed',
          inset: 0,
          zIndex: -1,
          overflow: 'hidden',
          pointerEvents: 'none',
          background: night
            ? 'linear-gradient(#0B1B2B 0%, #0E2438 60%, #12344B 100%)'
            : 'linear-gradient(#FFF6E5 0%, #FFF6E5 65%, #E2F1EC 100%)',
          '&::before': night
            ? {
                content: '""',
                position: 'absolute',
                inset: '0 0 45% 0',
                backgroundImage: [
                  star(12, 14),
                  star(27, 38, 1.4),
                  star(44, 9),
                  star(58, 30),
                  star(71, 12, 1.6),
                  star(86, 42),
                  star(93, 18),
                  star(35, 66),
                  star(79, 70),
                ].join(','),
              }
            : {},
          '&::after': {
            content: '""',
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 70,
            opacity: night ? 0.5 : 0.7,
            backgroundImage: wave(night ? '#1B4560' : '#BFE3DA'),
            backgroundSize: '120px 70px',
          },
        };
      }}
    />
  );
}
