import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useMorse } from '../../audio/useMorse';
import { DitSays } from '../../components/Dit';
import { Page } from '../../components/Page';
import { charactersUpTo } from '../../content/units';
import { SHORTHAND } from '../../content/words';
import { isSolid, masteryOf } from '../../learning/mastery';
import { labelOf, nameOf, soundWord } from '../../morse/code';
import { useSave } from '../../store/useStore';

export function Codebook() {
  const save = useSave();
  const { play } = useMorse();
  const [last, setLast] = useState<string | null>(null);
  const known = charactersUpTo(8).filter((c) => save.characters[c]);
  const relaxed = save.settings.relaxedTiming;
  return (
    <Page title="Codebook" intro="Every sound you’ve met. Tap one to hear it.">
      {known.length === 0 && (
        <DitSays>It’s empty for now. Your first lesson adds the first two sounds.</DitSays>
      )}
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' }}>
        {known.map((c) => {
          const solid = isSolid(save.characters[c], relaxed);
          return (
            <ButtonBase
              key={c}
              onClick={() => {
                setLast(c);
                void play(c);
              }}
              aria-label={`${nameOf(c)}, ${soundWord(c)}, ${solid ? 'solid' : 'still learning'}`}
              sx={(t) => ({
                p: 1.25,
                borderRadius: '20px',
                bgcolor: 'background.paper',
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
                border: `2px solid ${last === c ? t.palette.primary.main : t.palette.divider}`,
                boxShadow: `0 4px 0 ${t.palette.edge}`,
                '&:active': { transform: 'translateY(3px)', boxShadow: 'none' },
              })}
            >
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  width: '100%',
                  color: 'text.secondary',
                }}
              >
                <VolumeUpRounded sx={{ fontSize: 18 }} />
                {solid && <CheckCircleRounded sx={{ fontSize: 18, color: 'success.main' }} />}
              </Box>
              <Typography
                component="span"
                sx={{ fontFamily: 'h1.fontFamily', fontWeight: 600, fontSize: 38, lineHeight: 1.1 }}
              >
                {labelOf(c)}
              </Typography>
              <Typography
                component="span"
                sx={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'text.secondary',
                  minHeight: 40,
                  display: 'grid',
                  alignItems: 'center',
                }}
              >
                {soundWord(c)}
              </Typography>
              <LinearProgress
                aria-hidden
                variant="determinate"
                color={solid ? 'success' : 'primary'}
                value={masteryOf(save.characters[c], relaxed) * 100}
                sx={{ width: '100%', height: 6 }}
              />
            </ButtonBase>
          );
        })}
      </Box>
      {save.course.unlockedUnit === 8 && (
        <Box>
          <Typography variant="h2" sx={{ mb: 1 }}>
            Radio shorthand
          </Typography>
          <Box
            component="dl"
            sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, columnGap: 3 }}
          >
            {Object.entries(SHORTHAND).map(([k, v]) => (
              <Box key={k} sx={{ display: 'contents' }}>
                <Typography component="dt" sx={{ fontWeight: 800 }}>
                  {k}
                </Typography>
                <Typography component="dd" sx={{ m: 0 }}>
                  {v}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Page>
  );
}
