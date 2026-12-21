import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import LockRounded from '@mui/icons-material/LockRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { Page } from '../../components/Page';
import { charactersUpTo } from '../../content/units';
import { addDays, localDay } from '../../learning/dates';
import { isSolid, masteryOf } from '../../learning/mastery';
import { MILESTONES } from '../../learning/milestones';
import { personalPairs } from '../../learning/mixups';
import { visibleStreak } from '../../learning/streak';
import { labelOf, nameOf } from '../../morse/code';
import { useSave } from '../../store/useStore';
import { SpeedChart } from './SpeedChart';

const niceDate = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <Card component="section" sx={{ p: 2, display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr)' }}>
    <Box>
      <Typography variant="h2">{title}</Typography>
      {note && <Typography sx={{ color: 'text.secondary' }}>{note}</Typography>}
    </Box>
    {children}
  </Card>
);

const Tile = ({ value, label }: { value: string | number; label: string }) => (
  <Card sx={{ p: 1.5, textAlign: 'center' }}>
    <Typography sx={{ fontFamily: 'h1.fontFamily', fontWeight: 600, fontSize: 28 }}>{value}</Typography>
    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>
      {label}
    </Typography>
  </Card>
);

export function ProgressScreen() {
  const save = useSave();
  const today = localDay(new Date());
  const relaxed = save.settings.relaxedTiming;
  const all = charactersUpTo(8);
  const solid = all.filter((c) => isSolid(save.characters[c], relaxed));
  const speeds = Object.entries(save.speedByDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30);
  const days = Array.from({ length: 35 }, (_, i) => addDays(today, i - 34));
  const active = days.filter((d) => save.xp.byDay[d]).length;
  const pairs = personalPairs(save).slice(0, 6);

  return (
    <Page title="Progress">
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' } }}>
        <Tile value={visibleStreak(save.streak, today)} label="Day streak" />
        <Tile value={save.xp.total.toLocaleString('en-GB')} label="Total XP" />
        <Tile value={solid.length} label={`Solid, of ${all.length}`} />
        <Tile value={save.bests.wpm || '–'} label="Best WPM" />
      </Box>

      <Section
        title="Speed"
        note={
          speeds.length
            ? `You’re practising at ${save.difficulty.overallWpm} words per minute.`
            : 'Finish a lesson to start tracking your speed.'
        }
      >
        {speeds.length > 1 && (
          <SpeedChart points={speeds.map(([day, wpm]) => ({ label: niceDate(day), wpm }))} />
        )}
      </Section>

      <Section
        title="Last five weeks"
        note={`You practised on ${active} ${active === 1 ? 'day' : 'days'} out of 35.`}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: '4px',
            maxWidth: 340,
          }}
        >
          {days.map((d) => {
            const xp = save.xp.byDay[d] ?? 0;
            const strength = xp === 0 ? 0 : Math.min(1, 0.35 + (xp / save.profile.dailyGoalXp) * 0.65);
            const label = `${niceDate(d)}: ${xp} XP`;
            return (
              <Tooltip key={d} title={label} enterTouchDelay={0}>
                <Box
                  role="img"
                  aria-label={label}
                  sx={(t) => ({
                    height: 30,
                    borderRadius: '8px',
                    background: strength
                      ? `color-mix(in srgb, #FFC145 ${strength * 100}%, ${t.palette.background.paper})`
                      : t.palette.background.default,
                    border: `1px solid ${t.palette.divider}`,
                    ...(d === today && { outline: `2px solid ${t.palette.text.primary}` }),
                  })}
                />
              </Tooltip>
            );
          })}
        </Box>
      </Section>

      <Section title="Characters" note="Brighter means stronger. A ring marks the solid ones.">
        <Box
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(40px, 1fr))', gap: '6px' }}
        >
          {all.map((c) => {
            const m = masteryOf(save.characters[c], relaxed);
            const done = solid.includes(c);
            const label = `${nameOf(c)}: ${!save.characters[c] ? 'not learned yet' : done ? 'solid' : `${Math.round(m * 100)}% there`}`;
            return (
              <Tooltip key={c} title={label} enterTouchDelay={0}>
                <Box
                  role="img"
                  aria-label={label}
                  sx={(t) => ({
                    height: 40,
                    borderRadius: '10px',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    border: `2px solid ${done ? t.palette.success.main : t.palette.divider}`,
                    background: m
                      ? `color-mix(in srgb, #FFC145 ${m * 100}%, ${t.palette.background.default})`
                      : 'transparent',
                    // Ink on amber once the fill is bright enough to need it.
                    color: m > 0.5 ? '#0B1B2B' : m > 0 ? 'text.primary' : 'text.secondary',
                  })}
                >
                  {labelOf(c)}
                </Box>
              </Tooltip>
            );
          })}
        </Box>
      </Section>

      <Section
        title="Common mix-ups"
        note={pairs.length ? 'These come up more often in your lessons.' : 'None right now. Clear signals!'}
      >
        {pairs.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {pairs.map(([a, b]) => (
              <Box
                key={a + b}
                sx={{ px: 2, py: 1, borderRadius: '12px', bgcolor: 'raised', fontWeight: 800 }}
              >
                {labelOf(a)} and {labelOf(b)}
              </Box>
            ))}
          </Box>
        )}
      </Section>

      <Section
        title="Milestones"
        note={`${Object.keys(save.milestones).length} of ${MILESTONES.length} earned`}
      >
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5 }}>
          {MILESTONES.map((m) => {
            const at = save.milestones[m.id];
            return (
              <Box component="li" key={m.id} sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                {at ? (
                  <EmojiEventsRounded sx={{ color: 'secondary.main' }} titleAccess="Earned" />
                ) : (
                  <LockRounded sx={{ color: 'text.secondary' }} titleAccess="Not yet earned" />
                )}
                <Box>
                  <Typography sx={{ fontWeight: 800 }}>{m.title}</Typography>
                  <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>
                    {at ? `Earned ${niceDate(localDay(new Date(at)))}` : m.detail}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
      </Section>
    </Page>
  );
}
