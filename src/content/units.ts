export interface Unit {
  id: number;
  name: string;
  tagline: string;
  /** New characters, introduced in these groups. */
  groups: string[][];
  finale: string;
}

const g = (...groups: string[]) => groups.map((x) => x.split(' '));

export const UNITS: Unit[] = [
  {
    id: 1,
    name: 'Lantern Bay',
    tagline: 'Light your very first lamp',
    groups: g('E T', 'A N'),
    finale: 'AN ANT ATE AT TEN',
  },
  {
    id: 2,
    name: 'Moonlit Cove',
    tagline: 'Send a proper SOS',
    groups: g('I M', 'S O'),
    finale: 'SOS SOS NO STEAM IN MIST',
  },
  {
    id: 3,
    name: 'Echo Island',
    tagline: 'Say hello across the water',
    groups: g('R H', 'D L'),
    finale: 'OLD SAILOR HEARD A HORN NEAR THE ISLAND',
  },
  {
    id: 4,
    name: 'Clockwork Quay',
    tagline: 'Keep the harbour ticking',
    groups: g('U C', 'W K'),
    finale: 'WE STRUCK ROCK AND TOOK ON WATER',
  },
  {
    id: 5,
    name: 'Foghorn Point',
    tagline: 'Find your way through fog',
    groups: g('P G', 'Y F'),
    finale: 'THICK FOG FOLLOW MY LAMP TO SAFETY',
  },
  {
    id: 6,
    name: 'Jovial Jetty',
    tagline: 'Finish the whole alphabet',
    groups: g('B V', 'J X', 'Q Z'),
    finale: 'QUICK JOB BY BRAVE CREW ALL SAVED AT ZERO SIX',
  },
  {
    id: 7,
    name: 'Number Narrows',
    tagline: 'Times, dates and prices',
    groups: g('1 2', '3 4', '5 6', '7 8', '9 0'),
    finale: 'LAT 51 30 N LONG 4 15 W AT 2140',
  },
  {
    id: 8,
    name: 'Radio Rock',
    tagline: 'Make contact on the air',
    groups: g('. ,', '? /', '= <AR> <SK>'),
    finale: 'CQ CQ DE QQ1DT K',
  },
];

export const unitById = (id: number) => UNITS.find((u) => u.id === id);

export const charactersIn = (unit: Unit) => unit.groups.flat();

export const charactersUpTo = (unitId: number) => UNITS.filter((u) => u.id <= unitId).flatMap(charactersIn);
