import BackspaceRounded from '@mui/icons-material/BackspaceRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { labelOf, nameOf } from '../morse/code';

const LETTERS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r) => [...r]);
const DIGITS = [...'1234567890'];
const SIGNS = ['.', ',', '?', '/', '=', '<AR>', '<SK>'];

interface Props {
  known: string[];
  onKey: (char: string) => void;
  onBackspace?: () => void;
  disabled?: boolean;
  /** The letter picked but not yet confirmed. */
  selected?: string | null;
}

/** The app's own keyboard. Characters not learned yet are dimmed. */
export function AnswerPad({ known, onKey, onBackspace, disabled = false, selected }: Props) {
  const has = new Set(known);
  const rows = [
    ...(DIGITS.some((d) => has.has(d)) ? [DIGITS] : []),
    ...LETTERS,
    ...(SIGNS.some((d) => has.has(d)) ? [SIGNS] : []),
  ];
  const height = rows.length > 3 ? 44 : 52;
  return (
    <Box
      role="group"
      aria-label="Answer keyboard"
      sx={{
        display: 'grid',
        gap: 0.6,
        width: '100%',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'manipulation',
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {rows.map((row, i) => (
        <Box key={i} sx={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
          {row.map((ch) => {
            const off = disabled || !has.has(ch);
            return (
              <ButtonBase
                key={ch}
                disabled={off}
                aria-label={nameOf(ch)}
                aria-pressed={selected === undefined ? undefined : selected === ch}
                // Keeps focus on the exercise, so the physical keyboard carries on working.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onKey(ch)}
                sx={(t) => ({
                  flex: '1 1 0',
                  maxWidth: 58,
                  height,
                  borderRadius: '10px',
                  fontFamily: 'h1.fontFamily',
                  fontSize: ch.length > 1 ? 15 : 20,
                  fontWeight: 600,
                  color: 'text.primary',
                  bgcolor: 'raised',
                  boxShadow: `0 3px 0 ${t.palette.edge}`,
                  border: `1px solid ${t.palette.divider}`,
                  '&:active': {
                    transform: 'translateY(2px)',
                    boxShadow: 'none',
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                  },
                  ...(selected === ch && {
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    borderColor: 'primary.light',
                  }),
                  '&.Mui-disabled': { opacity: has.has(ch) ? 0.7 : 0.28, boxShadow: 'none' },
                })}
              >
                {labelOf(ch)}
              </ButtonBase>
            );
          })}
          {onBackspace && row === LETTERS[2] && (
            <ButtonBase
              aria-label="Delete last letter"
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onBackspace}
              sx={(t) => ({
                flex: '1.5 1 0',
                maxWidth: 80,
                height,
                borderRadius: '10px',
                color: 'accentText',
                border: `1px solid ${t.palette.divider}`,
              })}
            >
              <BackspaceRounded fontSize="small" />
            </ButtonBase>
          )}
        </Box>
      ))}
    </Box>
  );
}
