import type { TileColor } from './colors';
import type { CityId } from './meta';

/**
 * Landmark silhouettes for the later cities: a bell tower, a dome or a palm drawn dark
 * against the sky, the way a city looks from far off at dusk. Original pixel drawings, not
 * copies of a photograph or a painting.
 *
 * Letters stand for roles, not colours, so one drawing can be painted at several times of
 * day: X the silhouette, K the sky, O the sun or moon, W ground or water, L the glow low
 * in the sky, D small details (windows, seeds, sparkles), '.' unglazed ground.
 */
export const LANDMARK_IDS = [
  'belltower',
  'basilica',
  'cypresses',
  'mausoleum',
  'comares',
  'archway',
  'fountain',
  'pomegranate',
  'stupa',
  'candi',
  'volcano',
  'palms',
] as const;
export type LandmarkId = (typeof LANDMARK_IDS)[number];

export const SKY_MOODS = ['dusk', 'dawn', 'night', 'day'] as const;
export type SkyMood = (typeof SKY_MOODS)[number];

/** The cities whose mosaics turn into silhouettes, and the four landmarks of each. */
export const LANDMARKS_OF_CITY: Readonly<Partial<Record<CityId, readonly LandmarkId[]>>> = {
  ravenna: ['belltower', 'basilica', 'cypresses', 'mausoleum'],
  granada: ['comares', 'archway', 'fountain', 'pomegranate'],
  yogyakarta: ['stupa', 'candi', 'volcano', 'palms'],
};

const DRAWINGS: Readonly<Record<LandmarkId, readonly string[]>> = {
  // A round bell tower beside a long basilica roof, as on the Ravenna plain.
  belltower: [
    'KKKKKKKKKKKKK',
    'KKOOKKKKKXKKK',
    'KOOOOKKKXXXKK',
    'KOOOOKKKXDXKK',
    'KKOOKKKKXXXKK',
    'LLLLLLLLXDXLL',
    'LLLLLLLLXXXLL',
    'LLLXLLLLXDXLL',
    'LLXXXLLLXXXLL',
    'LXXXXXXXXXXXL',
    'XXDXXDXXXDXXX',
    'XXXXXXXXXXXXX',
    'WWWWWWWWWWWWW',
  ],
  // An octagonal church stepping up to its dome.
  basilica: [
    'KKKKKKKKKKKKK',
    'KKKKKKKKKKOOK',
    'KKKKKKXKKOOOO',
    'KKKKKXXXKOOOO',
    'KKKKXXXXXKOOK',
    'LLLLXDXDXLLLL',
    'LLXXXXXXXXXLL',
    'LLXDXXDXXDXLL',
    'XXXXXXXXXXXXX',
    'XDXXDXXXDXXDX',
    'XXXXXXXXXXXXX',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // Three cypresses on a hillside.
  cypresses: [
    'KKKKKKKKKKKKK',
    'KOOKKKKKKKKKK',
    'OOOOKKKXKKKKK',
    'OOOOKKKXKKKXK',
    'KOOKKKXXXKKXK',
    'LLXLLLXXXLXXX',
    'LLXLLLXXXLXXX',
    'LXXXLXXXXXXXX',
    'LXXXLXXXXXXXX',
    'WXXXWWXXXWXXX',
    'WWXWWWWXWWWXW',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // A round two-storey tomb under a low dome.
  mausoleum: [
    'KKKKKKKKKKKKK',
    'KKKKKKKKKKOOK',
    'KKKXXXXXKOOOO',
    'KKXXXXXXXOOOO',
    'LLXDXDXDXLOOL',
    'LLXXXXXXXLLLL',
    'LXXXXXXXXXLLL',
    'LXDXXDXXDXLLL',
    'LXXXXXXXXXLLL',
    'XXXXXXXXXXXLL',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // A square palace tower with battlements over the town wall and its gate.
  comares: [
    'KKKKKKKKKKKKK',
    'KOOKKKKKKKKKK',
    'OOOOKXKXKXKKK',
    'OOOOKXXXXXKKK',
    'KOOKKXDXDXKKK',
    'LLLLLXXXXXLLL',
    'LXLXLXDXDXLXL',
    'LXXXLXXXXXXXX',
    'XXXXXXXXXXXXX',
    'XDXXXXDDXXXDX',
    'XXXXXXDDXXXXX',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // Looking out through a horseshoe arch onto a garden.
  archway: [
    'XXXXXXXXXXXXX',
    'XDXDXDXDXDXDX',
    'XXXXXXXXXXXXX',
    'XXXXKKKKKXXXX',
    'XXXKKKOKKKXXX',
    'XXKKKOOOKKKXX',
    'XXKKKKOKKKKXX',
    'XXLLLLLLLLLXX',
    'XXXLLLLLLLXXX',
    'XXXWWWWWWWXXX',
    'XXXWWWWWWWXXX',
    'XDXWWWWWWWXDX',
    'XXXWWWWWWWXXX',
  ],
  // A fountain basin on its pedestal, water rising from the top.
  fountain: [
    'KKKKKKKKKKKKK',
    'KOOKKKDKKKKKK',
    'OOOOKDKDKKKKK',
    'OOOOKKXKKKKKK',
    'KOOKKXXXKKKKK',
    'LLXXXXXXXXXLL',
    'LLLXXXXXXXLLL',
    'LLLLLXXXLLLLL',
    'LLLLLXXXLLLLL',
    'LXXXXXXXXXXXL',
    'XXDXXDXDXXDXX',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // The pomegranate the city is named after, split to show its seeds.
  pomegranate: [
    'KKKKKKKKKKKOK',
    'KKKKXKXKXKOOO',
    'KKKKXXXXXKKOK',
    'KKKXXXXXXXKKK',
    'KKXXXXXXXXXKK',
    'LXXXDDXDDXXXL',
    'LXXDDDDDDDXXL',
    'LXXXDDXDDXXXL',
    'LXXXXXXXXXXXL',
    'LLXXXXXXXXXLL',
    'WWWXXXXXXXWWW',
    'WWWWWXXXWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // A bell-shaped stupa on stepped terraces.
  stupa: [
    'KKKKKKKKKKKKK',
    'KOOKKKXKKKKKK',
    'OOOOKKXKKKKKK',
    'OOOOKXXXKKKKK',
    'KOOKXXXXXKKKK',
    'LLLXXDXDXXLLL',
    'LLLXXXXXXXLLL',
    'LLXXDXDXDXXLL',
    'LXXXXXXXXXXXL',
    'XXDXXDXDXXDXX',
    'XXXXXXXXXXXXX',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // A tall temple spire between two small shrines.
  candi: [
    'KKKKKKXKKKKKK',
    'KKKKKKXKKKOOK',
    'KKKKKXXXKOOOO',
    'KKKKKXDXKOOOO',
    'KKKKXXXXXKOOK',
    'LLLLXXDXXLLLL',
    'LXLLXXXXXLLXL',
    'XXXLXXDXXLXXX',
    'XDXXXXXXXXXDX',
    'XXXXXXDXXXXXX',
    'XXXXXDDDXXXXX',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
  // A volcano breathing a little smoke over rice terraces.
  volcano: [
    'KKKK..KKKKKKK',
    'KKK....KKKOOK',
    'KKKK..KKKOOOO',
    'KKKKK.KKKOOOO',
    'KKKKKXXKKKOOK',
    'LLLLXXXXLLLLL',
    'LLLXXXXXXLLLL',
    'LLXXXXXXXXLLL',
    'LXXXXXXXXXXLL',
    'XXXXXXXXXXXXL',
    'WWWWWWWWWWWWW',
    'WDWWWDWWWDWWW',
    'WWWWWWWWWWWWW',
  ],
  // A coconut palm leaning over the shore.
  palms: [
    'KKKKKKKKKKKKK',
    'KOOKKXXKXXKKK',
    'OOOOXXKXKKXXK',
    'OOOOXKKXKKKXK',
    'KOOKKKKXKKKKK',
    'LLLLLLLXLLLLL',
    'LLLLLLXLLLLLL',
    'LLLLLLXLLLLLL',
    'LLLLLXLLLLLLL',
    'LLLLLXLLLLLLL',
    'WWWWXXXWWWWWW',
    'WWWWWWWWWWWWW',
    'WWWWWWWWWWWWW',
  ],
};

/** Each time of day paints the roles in its own colours; the silhouette always stays dark. */
const MOODS: Readonly<Record<SkyMood, Readonly<Record<string, TileColor>>>> = {
  dusk: { X: 'cobalt', K: 'aubergine', O: 'saffron', W: 'green', L: 'coral', D: 'saffron' },
  dawn: { X: 'aubergine', K: 'turquoise', O: 'saffron', W: 'green', L: 'coral', D: 'coral' },
  night: { X: 'aubergine', K: 'cobalt', O: 'saffron', W: 'green', L: 'turquoise', D: 'saffron' },
  day: { X: 'cobalt', K: 'turquoise', O: 'saffron', W: 'green', L: 'coral', D: 'coral' },
};

/**
 * Roles in the order they are kept when a level asks for fewer colours: a dropped glow
 * becomes sky, dropped details join the silhouette, and dropped ground is left unglazed.
 */
const ROLE_ORDER = ['X', 'K', 'O', 'W', 'L', 'D'] as const;
const FALLBACK: Readonly<Record<string, string>> = { L: 'K', D: 'X', W: '.' };

export interface LandmarkPainting {
  readonly landmark: LandmarkId;
  readonly sky: SkyMood;
  /** Drawn mirror-wise, so the sun sits on the other side. */
  readonly mirror: boolean;
}

export interface LandmarkMosaic {
  /** Digit n refers to palette[n - 1]; '.' is unglazed ground. */
  readonly rows: string[];
  readonly palette: TileColor[];
}

export function landmarkMosaic(painting: LandmarkPainting, colors: number): LandmarkMosaic {
  const kept = new Set<string>(ROLE_ORDER.slice(0, Math.max(3, colors)));
  const resolve = (role: string): string => {
    let current = role;
    while (current !== '.' && !kept.has(current)) current = FALLBACK[current] ?? '.';
    return current;
  };
  const mood = MOODS[painting.sky];
  const palette: TileColor[] = [];
  const rows = DRAWINGS[painting.landmark].map((row) => {
    const letters = painting.mirror ? [...row].reverse() : [...row];
    return letters
      .map((letter) => {
        const role = resolve(letter);
        const color = mood[role];
        if (!color) return '.';
        let index = palette.indexOf(color);
        if (index < 0) index = palette.push(color) - 1;
        return String(index + 1);
      })
      .join('');
  });
  return { rows, palette };
}

export function landmarkDrawing(id: LandmarkId): readonly string[] {
  return DRAWINGS[id];
}
