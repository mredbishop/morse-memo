import CompareArrowsRounded from '@mui/icons-material/CompareArrowsRounded';
import ForumRounded from '@mui/icons-material/ForumRounded';
import GraphicEqRounded from '@mui/icons-material/GraphicEqRounded';
import RadioRounded from '@mui/icons-material/RadioRounded';
import SpeedRounded from '@mui/icons-material/SpeedRounded';
import SosRounded from '@mui/icons-material/SosRounded';
import TouchAppRounded from '@mui/icons-material/TouchAppRounded';
import type { SaveData } from '../../store/schema';

const passed = (unit: number) => (s: SaveData) => s.course.passed.includes(unit);

export const MODES = [
  {
    id: 'mixups',
    title: 'Mix-ups',
    detail: 'Either-or drills on the sounds you confuse',
    needs: 'Learn 4 characters',
    Icon: CompareArrowsRounded,
    open: (s: SaveData) => Object.keys(s.characters).length >= 4,
  },
  {
    id: 'stream',
    title: 'Word stream',
    detail: 'Word after word at your speed',
    needs: 'Pass unit 1',
    Icon: GraphicEqRounded,
    open: passed(1),
  },
  {
    id: 'key',
    title: 'Straight key',
    detail: 'Send freely and watch it decode',
    needs: 'Pass unit 1',
    Icon: TouchAppRounded,
    open: passed(1),
  },
  {
    id: 'speed',
    title: 'Speed run',
    detail: 'How many sounds in 60 seconds?',
    needs: 'Pass unit 2',
    Icon: SpeedRounded,
    open: passed(2),
  },
  {
    id: 'storm',
    title: 'Storm',
    detail: 'Copy words through rising static',
    needs: 'Pass unit 3',
    Icon: SosRounded,
    open: passed(3),
  },
  {
    id: 'radio',
    title: 'Radio room',
    detail: 'Answer simulated stations on the air',
    needs: 'Pass unit 7',
    Icon: RadioRounded,
    open: passed(7),
  },
  {
    id: 'message',
    title: 'Message a friend',
    detail: 'Share a message only ears can read',
    needs: '',
    Icon: ForumRounded,
    open: () => true,
  },
];
