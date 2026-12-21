import CellTowerRounded from '@mui/icons-material/CellTowerRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import DirectionsBoatRounded from '@mui/icons-material/DirectionsBoatRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import HearingRounded from '@mui/icons-material/HearingRounded';
import LightRounded from '@mui/icons-material/LightRounded';
import LockRounded from '@mui/icons-material/LockRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import SailingRounded from '@mui/icons-material/SailingRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import TsunamiRounded from '@mui/icons-material/TsunamiRounded';
import AnchorRounded from '@mui/icons-material/AnchorRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import type { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Dit } from '../../components/Dit';
import { UNITS, type Unit } from '../../content/units';
import { isLessonOpen, nextLesson } from '../../learning/progress';
import { labelOf } from '../../morse/code';
import type { SaveData } from '../../store/schema';
import { useReducedMotion } from '../../theme/useAppearance';
import { lessonSquare, place, SQUARES, unitSquare, type Square } from './board';

export const STOPS = [
  LightRounded,
  DarkModeRounded,
  HearingRounded,
  ScheduleRounded,
  TsunamiRounded,
  SailingRounded,
  DirectionsBoatRounded,
  CellTowerRounded,
];

/** Gap between squares, as a share of the distance between their centres. */
const GAP = 0.2;

interface Props {
  save: SaveData;
  /** A unit that has just been lit. */
  lit?: number | undefined;
  /** The lesson just finished, so Dit can walk on from it. */
  from?: string | undefined;
  onUnit: (unit: Unit) => void;
}

export function Board({ save, lit, from, onUnit }: Props) {
  const columns = useMediaQuery((t: Theme) => t.breakpoints.up('sm'), { noSsr: true }) ? 7 : 4;
  const reduced = useReducedMotion();
  const rows = SQUARES.length / columns;
  // Everything is sized from the board's own width, so it scales to any screen.
  const pitch = 100 / (columns - GAP);
  const cq = (n: number) => `${n * pitch}cqw`;
  const size = 1 - GAP;

  const next = nextLesson(save);
  const here = next ? lessonSquare(next) : SQUARES.length - 1;
  const started = lessonSquare(from);
  const [token, setToken] = useState(started >= 0 && !reduced ? started : here);
  const focus = useRef<HTMLDivElement>(null);

  useEffect(() => {
    focus.current?.scrollIntoView({ block: 'center' });
    const timer = setTimeout(() => setToken(here), 500);
    return () => clearTimeout(timer);
  }, [here]);

  const at = (index: number) => {
    const { row, col } = place(index, columns);
    return { left: cq(col), bottom: cq(row) };
  };
  const target = lit ? unitSquare(lit) : here;

  return (
    <Box
      sx={(t) => ({
        p: 1.25,
        borderRadius: '24px',
        bgcolor: 'background.paper',
        border: `3px solid ${t.palette.divider}`,
        boxShadow: `0 7px 0 ${t.palette.edge}`,
      })}
    >
      <Box sx={{ containerType: 'inline-size' }}>
        <Box
          component="ol"
          aria-label="Game board"
          sx={{ position: 'relative', listStyle: 'none', m: 0, p: 0, height: cq(rows - GAP) }}
        >
          {SQUARES.map((square, i) => {
            const { row, col } = place(i, columns);
            const after = place(i + 1, columns);
            const last = i === SQUARES.length - 1;
            return (
              <Box component="li" key={i} sx={{ position: 'static' }}>
                {!last && <PathPiece from={{ row, col }} to={after} walked={i < here} cq={cq} />}
                <Box
                  ref={i === target ? focus : undefined}
                  sx={{ position: 'absolute', ...at(i), width: cq(size), height: cq(size), zIndex: 2 }}
                >
                  <Tile square={square} number={i + 1} save={save} now={i === here} cq={cq} onUnit={onUnit} />
                </Box>
              </Box>
            );
          })}
          <Box
            component="li"
            aria-hidden
            data-testid="token"
            sx={{
              position: 'absolute',
              ...at(token),
              zIndex: 4,
              pointerEvents: 'none',
              transform: `translate(-22%, -${size * pitch * 0.62}cqw)`,
              transition: reduced ? 'none' : 'left 700ms ease-in-out, bottom 700ms ease-in-out',
            }}
          >
            <Dit size={34} mood={next ? 'idle' : 'party'} />
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

type Spot = { row: number; col: number };

/** The path between two neighbouring squares: amber once you've walked it. */
function PathPiece({
  from,
  to,
  walked,
  cq,
}: {
  from: Spot;
  to: Spot;
  walked: boolean;
  cq: (n: number) => string;
}) {
  const across = from.row === to.row;
  const half = (1 - GAP) / 2;
  const thick = 0.2;
  return (
    <Box
      aria-hidden
      sx={(t) => {
        const stone = walked ? t.palette.primary.contrastText : t.palette.text.secondary;
        return {
          position: 'absolute',
          zIndex: 1,
          left: cq(across ? Math.min(from.col, to.col) + half : from.col + half - thick / 2),
          bottom: cq(across ? from.row + half - thick / 2 : from.row + half),
          width: cq(across ? 1 : thick),
          height: cq(across ? thick : 1),
          bgcolor: walked ? 'primary.main' : 'divider',
          backgroundImage: `radial-gradient(circle, ${stone} 28%, transparent 32%)`,
          backgroundSize: `${cq(0.1)} ${cq(0.1)}`,
          backgroundPosition: 'center',
          backgroundRepeat: across ? 'repeat-x' : 'repeat-y',
        };
      }}
    />
  );
}

const HUES = ['primary', 'secondary', 'success', 'error'] as const;

interface TileProps {
  square: Square;
  number: number;
  save: SaveData;
  now: boolean;
  cq: (n: number) => string;
  onUnit: (unit: Unit) => void;
}

function Tile({ square, number, save, now, cq, onUnit }: TileProps) {
  const unit = square.kind === 'unit' ? square.unit.id : square.kind === 'lesson' ? square.lesson.unit : 0;
  const hue = HUES[Math.max(0, unit - 1) % HUES.length] as (typeof HUES)[number];
  const passed = save.course.passed.includes(unit);

  let content;
  let label: string;
  let state: 'done' | 'open' | 'locked' | 'plain';
  let action = {};
  if (square.kind === 'unit') {
    const Icon = STOPS[unit - 1] ?? LightRounded;
    state = passed ? 'done' : 'plain';
    label = `Unit ${unit}: ${square.unit.name}, ${passed ? 'lamp lit' : unit > save.course.unlockedUnit ? 'locked' : 'open'}`;
    content = (
      <>
        <Icon sx={{ fontSize: cq(0.34) }} />
        <Caption cq={cq}>{square.unit.name}</Caption>
      </>
    );
    action = { onClick: () => onUnit(square.unit) };
  } else if (square.kind === 'lesson') {
    const { lesson } = square;
    const open = isLessonOpen(save, lesson.id);
    const done = passed || !!save.course.lessons[lesson.id];
    state = !open ? 'locked' : done ? 'done' : 'open';
    label = `${lesson.title}, ${!open ? 'locked' : done ? 'done' : now ? 'up next' : 'open'}`;
    const Icon =
      lesson.type === 'checkpoint' ? FlagRounded : lesson.type === 'story' ? MenuBookRounded : HearingRounded;
    content =
      lesson.type === 'pair' ? (
        <Box
          component="span"
          sx={{
            fontFamily: 'h1.fontFamily',
            fontWeight: 600,
            fontSize: cq(lesson.newCharacters.length > 2 ? 0.17 : 0.29),
            whiteSpace: 'nowrap',
          }}
        >
          {lesson.newCharacters.map(labelOf).join(' ')}
        </Box>
      ) : (
        <>
          <Icon sx={{ fontSize: cq(0.32) }} />
          <Caption cq={cq}>{lesson.title.replace('Radio s', 'S')}</Caption>
        </>
      );
    action = open ? { component: Link, to: `/lesson/${lesson.id}`, nativeButton: false } : { disabled: true };
  } else {
    const finish = square.kind === 'finish';
    const won = finish && save.course.passed.length === UNITS.length;
    const Icon = finish ? EmojiEventsRounded : AnchorRounded;
    state = !finish || won ? 'done' : 'plain';
    label = finish ? `Finish, ${won ? 'reached' : 'not reached yet'}` : 'Start';
    content = (
      <>
        <Icon sx={{ fontSize: cq(0.36) }} />
        <Caption cq={cq}>{finish ? 'Finish' : 'Start'}</Caption>
      </>
    );
  }

  const Badge = state === 'done' ? CheckCircleRounded : state === 'locked' ? LockRounded : null;
  const still = square.kind === 'start' || square.kind === 'finish';
  return (
    <ButtonBase
      {...(still ? { component: 'div', role: 'img', tabIndex: -1, nativeButton: false } : action)}
      aria-label={label}
      sx={(t) => {
        const main = t.palette[hue].main;
        const paper = t.palette.background.paper;
        const lamp = square.kind === 'unit' && passed;
        const amber = state === 'open' || lamp;
        return {
          width: '100%',
          height: '100%',
          borderRadius: cq(0.14),
          position: 'relative',
          flexDirection: 'column',
          gap: '2px',
          pb: cq(0.05),
          fontFamily: 'body1.fontFamily',
          color: 'text.primary',
          background: `color-mix(in srgb, ${main} ${state === 'locked' ? 10 : 24}%, ${paper})`,
          border: `2px solid ${main}`,
          boxShadow: `0 4px 0 ${t.palette.edge}`,
          '&:active': still ? {} : { transform: 'translateY(3px)', boxShadow: 'none' },
          ...(state === 'locked' && { color: 'text.secondary', borderStyle: 'dashed' }),
          ...(amber && {
            background: t.palette.primary.main,
            borderColor: t.palette.primary.light,
            color: 'primary.contrastText',
            boxShadow: `0 4px 0 ${t.palette.primary.dark}, 0 0 18px ${t.palette.glow}`,
          }),
          ...(now && { outline: `3px solid ${t.palette.text.primary}`, outlineOffset: 2 }),
        };
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ position: 'absolute', top: 2, right: 6, fontSize: 11, fontWeight: 800 }}
      >
        {number}
      </Box>
      {content}
      {Badge && (
        <Badge
          sx={{
            position: 'absolute',
            bottom: -5,
            right: -5,
            fontSize: 20,
            p: state === 'locked' ? '3px' : 0,
            borderRadius: '50%',
            bgcolor: 'background.paper',
            color: state === 'done' ? 'success.main' : 'text.secondary',
          }}
        />
      )}
    </ButtonBase>
  );
}

const Caption = ({ children, cq }: { children: string; cq: (n: number) => string }) => (
  <Box
    component="span"
    sx={{
      fontSize: `clamp(10.5px, ${cq(0.13)}, 15px)`,
      fontWeight: 800,
      lineHeight: 1.05,
      textAlign: 'center',
      px: '2px',
    }}
  >
    {children}
  </Box>
);
