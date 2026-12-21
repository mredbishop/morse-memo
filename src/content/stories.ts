/** Two stories per unit. Each unit's finale, in units.ts, is the third. */
export const STORIES: Record<number, { title: string; text: string }[]> = {
  1: [
    { title: 'The tent guest', text: 'AN ANT AT A TENT' },
    { title: 'Tea for ten', text: 'TEN ATE NEAT TEA' },
  ],
  2: [
    { title: 'Moon over the mast', text: 'NO MOON IS SEEN IN MIST' },
    { title: 'Messy matey', text: 'TOMATO STAINS ON MATES SEAT' },
  ],
  3: [
    { title: 'Hello out there', text: 'HELLO IS THIS THE SHORE RADIO' },
    { title: 'The mermaid', text: 'A MERMAID SAT ON A STONE AND TOLD OLD TALES' },
  ],
  4: [
    { title: 'Duck on deck', text: 'A DUCK TOOK THE WHEEL AND THE CREW SALUTED' },
    { title: 'Stopped clock', text: 'THE DOCK CLOCK STRUCK NOON AT SUNRISE' },
  ],
  5: [
    { title: 'Puffin patrol', text: 'FIFTY PUFFINS STOLE MY FISH AND CHIPS' },
    { title: 'Ghost ship', text: 'GHOST SHIP SPOTTED OFF THE POINT PLAYING LOUD PARTY MUSIC' },
  ],
  6: [
    { title: 'Quiz night', text: 'JOVIAL SQUID WINS THE HARBOUR QUIZ BY SIX' },
    { title: 'Lazy fox', text: 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG' },
  ],
  7: [
    { title: 'Morning tide', text: 'HIGH TIDE AT 0645 LOW TIDE AT 1320' },
    { title: 'Shopping list', text: '12 LEMONS 8 PIES 30 POUNDS LEAVE BY 1750 ON 24 DEC' },
  ],
  8: [
    {
      title: 'First contact',
      text: 'CQ CQ DE QQ1DT K = QQ1DT DE QQ7MY = HELLO, NAME IS MAY. = QTH CARDIFF. = QSL? 73 <SK>',
    },
    { title: 'Weather report', text: 'QQ7MY DE QQ1DT = RST 599. = FOG HERE, SUN THERE? = 73 <AR>' },
  ],
};

/** Splits a message into short phrases for decoding one at a time. */
export function phrases(text: string, max = 12): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out;
}
