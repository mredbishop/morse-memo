import TouchAppRounded from '@mui/icons-material/TouchAppRounded';
import Box from '@mui/material/Box';
import { useCallback, useEffect, useRef, useState } from 'react';
import { engine } from '../audio/engine';
import { useSettings } from '../store/useStore';

interface Props {
  onPress?: () => void;
  /** Called after each release with how long the key was held, in ms. */
  onRelease: (heldMs: number, startedAt: number) => void;
  disabled?: boolean;
  label?: string;
}

/** One big straight key, for touch, mouse or the Space bar. */
export function Keyer({
  onPress,
  onRelease,
  disabled = false,
  label = 'Morse key: hold for dah, tap for dit',
}: Props) {
  const { toneHz, volume, signalMode, vibration } = useSettings();
  const downAt = useRef<number | null>(null);
  const [down, setDown] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  // Ready for the Space bar straight away.
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);

  const press = () => {
    if (disabled || downAt.current !== null) return;
    downAt.current = performance.now();
    setDown(true);
    if (signalMode !== 'flash') engine.keyDown(toneHz, volume);
    if (vibration) navigator.vibrate?.(2000);
    onPress?.();
  };
  const release = useCallback(
    (count = true) => {
      const start = downAt.current;
      if (start === null) return;
      downAt.current = null;
      setDown(false);
      engine.keyUp();
      if (vibration) navigator.vibrate?.(0);
      if (count) onRelease(performance.now() - start, start);
    },
    [onRelease, vibration],
  );

  useEffect(() => {
    const abort = () => release(false);
    window.addEventListener('blur', abort);
    return () => window.removeEventListener('blur', abort);
  }, [release]);
  useEffect(() => () => engine.keyUp(), []);

  return (
    <Box
      ref={ref}
      component="button"
      type="button"
      aria-label={label}
      disabled={disabled}
      data-testid="keyer"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        press();
      }}
      onPointerUp={() => release()}
      onPointerCancel={() => release(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.code !== 'Space') return;
        e.preventDefault();
        if (!e.repeat) press();
      }}
      onKeyUp={(e) => {
        if (e.code !== 'Space') return;
        e.preventDefault();
        release();
      }}
      onBlur={() => release(false)}
      sx={(t) => ({
        width: '100%',
        height: { xs: 168, sm: 200 },
        border: 0,
        borderRadius: '32px',
        cursor: 'pointer',
        p: 0,
        display: 'grid',
        placeItems: 'center',
        alignContent: 'center',
        gap: 0.5,
        font: 'inherit',
        fontWeight: 800,
        color: '#0B1B2B',
        background: down ? '#FFD680' : '#FFC145',
        boxShadow: down
          ? `0 2px 0 ${t.palette.primary.dark}, 0 0 40px ${t.palette.glow}`
          : `0 10px 0 ${t.palette.primary.dark}`,
        transform: down ? 'translateY(8px)' : 'none',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        '&:disabled': { opacity: 0.5, cursor: 'default' },
      })}
    >
      <TouchAppRounded sx={{ fontSize: 48 }} />
      Tap for dit, hold for dah
    </Box>
  );
}
