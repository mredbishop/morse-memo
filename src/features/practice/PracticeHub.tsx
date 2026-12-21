import LockRounded from '@mui/icons-material/LockRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router';
import { Page } from '../../components/Page';
import { useSave } from '../../store/useStore';
import { MODES } from './modes';

export function PracticeHub() {
  const save = useSave();
  return (
    <Page title="Practice" intro="Three minutes here keeps your streak alive.">
      <Box sx={{ display: 'grid', gap: 1.75, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '1fr 1fr' } }}>
        {MODES.map(({ id, title, detail, needs, Icon, open }) => {
          const ok = open(save);
          return (
            <Card key={id}>
              <CardActionArea
                {...(ok
                  ? { component: Link, to: `/practice/${id}`, nativeButton: false }
                  : { disabled: true })}
                sx={{
                  p: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  gap: 2,
                  minHeight: 92,
                  textAlign: 'left',
                }}
              >
                <Box
                  sx={{
                    width: 52,
                    height: 52,
                    borderRadius: '16px',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    bgcolor: ok ? 'primary.main' : 'raised',
                    color: ok ? 'primary.contrastText' : 'text.secondary',
                  }}
                >
                  {ok ? <Icon sx={{ fontSize: 30 }} /> : <LockRounded />}
                </Box>
                <Box>
                  <Typography variant="h3" component="h2">
                    {title}
                  </Typography>
                  <Typography sx={{ color: 'text.secondary' }}>{ok ? detail : `${needs} to open`}</Typography>
                </Box>
              </CardActionArea>
            </Card>
          );
        })}
      </Box>
    </Page>
  );
}
