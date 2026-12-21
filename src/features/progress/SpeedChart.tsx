import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import { useState } from 'react';

interface Point {
  label: string;
  wpm: number;
}

const W = 320;
const H = 150;
const LEFT = 26;
const BOTTOM = 22;
const TOP = 12;

/** Practice speed over the last 30 active days, one line on one axis. */
export function SpeedChart({ points }: { points: Point[] }) {
  const { palette } = useTheme();
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(10, ...points.map((p) => p.wpm));
  const top = max > 10 ? 20 : 10;
  const x = (i: number) => LEFT + (i / (points.length - 1)) * (W - LEFT - 10);
  const y = (w: number) => TOP + (1 - w / top) * (H - TOP - BOTTOM);
  const first = points[0] as Point;
  const last = points.at(-1) as Point;
  const shown = at === null ? last : (points[at] as Point);
  const text = { fill: palette.text.secondary, fontSize: 11, fontFamily: 'inherit' };
  return (
    <Box sx={{ touchAction: 'pan-y' }}>
      <Box aria-hidden sx={{ fontWeight: 800 }}>
        {shown.label}: {shown.wpm} WPM
      </Box>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Practice speed went from ${first.wpm} words per minute on ${first.label} to ${last.wpm} on ${last.label}.`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.round(((px - LEFT) / (W - LEFT - 10)) * (points.length - 1));
          setAt(Math.min(points.length - 1, Math.max(0, i)));
        }}
        onPointerLeave={() => setAt(null)}
      >
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - 10} y1={y(v)} y2={y(v)} stroke={palette.divider} />
            <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" {...text}>
              {v}
            </text>
          </g>
        ))}
        <text x={LEFT} y={H - 5} {...text}>
          {first.label}
        </text>
        <text x={W - 10} y={H - 5} textAnchor="end" {...text}>
          {last.label}
        </text>
        <polyline
          points={points.map((p, i) => `${x(i)},${y(p.wpm)}`).join(' ')}
          fill="none"
          stroke={palette.accentText}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {at !== null && (
          <line
            x1={x(at)}
            x2={x(at)}
            y1={TOP}
            y2={H - BOTTOM}
            stroke={palette.text.secondary}
            strokeDasharray="3 3"
          />
        )}
        <circle
          cx={x(at ?? points.length - 1)}
          cy={y(shown.wpm)}
          r={5}
          fill={palette.accentText}
          stroke={palette.background.paper}
          strokeWidth={2}
        />
      </svg>
    </Box>
  );
}
