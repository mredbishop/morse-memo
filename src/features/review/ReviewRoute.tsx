import Button from '@mui/material/Button';
import { useState } from 'react';
import { Link } from 'react-router';
import { DitSays } from '../../components/Dit';
import { Page } from '../../components/Page';
import { buildReview } from '../../learning/build';
import { localDay } from '../../learning/dates';
import { dueCharacters } from '../../learning/review';
import { useStore } from '../../store/useStore';
import { LessonFlow } from '../lesson/LessonFlow';

export function ReviewRoute() {
  const [today] = useState(() => localDay(new Date()));
  const [due] = useState(() => dueCharacters(useStore.getState().save, today).length);
  if (due > 0)
    return <LessonFlow onRetry={() => {}} build={(save) => buildReview(save, today, Math.random)} />;
  return (
    <Page title="Daily review">
      <DitSays mood="asleep">
        Nothing’s due today. Your memory’s in fine shape! Fancy drilling the sounds you mix up?
      </DitSays>
      <Button component={Link} nativeButton={false} to="/practice/mixups" variant="contained">
        Practise mix-ups
      </Button>
      <Button component={Link} nativeButton={false} to="/">
        Back to the map
      </Button>
    </Page>
  );
}
