import type { TileColor } from './colors';
import type { CityId } from './meta';

/**
 * Museum pieces drawn as pixel mosaics: each city's last level paints one object of the kind
 * its museums keep. The drawings are original simplifications, not copies of a single piece.
 *
 * Letters stand for tile colours so the drawings stay readable in code:
 * B cobalt, T turquoise, C coral, G green, A aubergine, S saffron, '.' unglazed ground.
 */
export const ARTIFACT_IDS = [
  'depas',
  'beeCoin',
  'peacock',
  'eagle',
  'iznikPlate',
  'lantern',
  'caravel',
  'talaveraJar',
  'fan',
  'astrolabe',
  'tulipVase',
  'elephant',
  'mask',
  'medallion',
  'unku',
] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

export const ARTIFACT_OF_CITY: Readonly<Record<CityId, ArtifactId>> = {
  troy: 'depas',
  ephesus: 'beeCoin',
  byzantium: 'peacock',
  konya: 'eagle',
  ottoman: 'iznikPlate',
  fez: 'lantern',
  lisbon: 'caravel',
  puebla: 'talaveraJar',
  kyoto: 'fan',
  samarkand: 'astrolabe',
  delft: 'tulipVase',
  jaipur: 'elephant',
  cairo: 'mask',
  isfahan: 'medallion',
  cusco: 'unku',
};

const LETTER: Readonly<Record<string, TileColor>> = {
  B: 'cobalt',
  T: 'turquoise',
  C: 'coral',
  G: 'green',
  A: 'aubergine',
  S: 'saffron',
};

const DRAWINGS: Readonly<Record<ArtifactId, readonly string[]>> = {
  // A two-handled goblet of the kind found in Troy's early levels.
  depas: [
    'ATATATATATATA',
    'T...........T',
    'A..SSSSSSS..A',
    'T.S.SCCCS.S.T',
    'AS..SSSSS..SA',
    'TS...SSS...ST',
    'A.S..SCS..S.A',
    'T..S.SSS.S..T',
    'A...SSCSS...A',
    'T.....S.....T',
    'A....GGG....A',
    'T...BBBBB...T',
    'ATATATATATATA',
  ],
  // The bee struck on the coins of Ephesus.
  beeCoin: [
    'BBBBSSSSSBBBB',
    'BBSSCCCCCSSBB',
    'BSCTT.A.TTCSB',
    'BSCTTTATTTCSB',
    'SCCTTAAATTCCS',
    'SCCGGSSSGGCCS',
    'SCCGGAAAGGCCS',
    'SCCCGSSSGCCCS',
    'SCCCCAAACCCCS',
    'BSCCCSSSCCCSB',
    'BSCCCCACCCCSB',
    'BBSSCCCCCSSBB',
    'BBBBSSSSSBBBB',
  ],
  // A peacock on a gold ground, a favourite of Byzantine mosaicists.
  peacock: [
    'AAAAAAAAAAAAA',
    'ASSGGGGGGGSSA',
    'ASGTGGTGGTGSA',
    'AGGGBGGGBGGGA',
    'AGTGGGTGGGTGA',
    'AGGGBGGGBGGGA',
    'ASGGGGBGGGGSA',
    'ASSGGGBGGGSSA',
    'ASSSSCBBSSSSA',
    'ASSSSSBBSSSSA',
    'ASSSSSBSBSSSA',
    'ASCCCCCCCCCSA',
    'AAAAAAAAAAAAA',
  ],
  // The double-headed eagle of the Seljuk palace tiles.
  eagle: [
    'GAGAGAGAGAGAG',
    'A..BB...BB..A',
    'G.BSBB.BBSB.G',
    'A..CBB.BBC..A',
    'G...BBBBB...G',
    'AB...BBB...BA',
    'GBB.BBBBB.BBG',
    'ABBBBBTBBBBBA',
    'G.BBBBTBBBB.G',
    'A...BBBBB...A',
    'G...B.B.B...G',
    'A..BBTBTBB..A',
    'GAGAGAGAGAGAG',
  ],
  // An Iznik dish: a tulip spray in a wave-and-rock rim.
  iznikPlate: [
    '....BBBBB....',
    '..BBTBTBTBB..',
    '.BTB.....BTB.',
    '.BB...C...BB.',
    'BTB..CCC..BTB',
    'BB.A.GCG.A.BB',
    'BT.AAG.GAA.TB',
    'BB..G.G.G..BB',
    'BTB..GGG..BTB',
    '.BB.SG.GS.BB.',
    '.BTB.GGG.BTB.',
    '..BBTBTBTBB..',
    '....BBBBB....',
  ],
  // A pierced brass lantern with coloured glass.
  lantern: [
    '......A......',
    '......S......',
    '.....SSS.....',
    '....SSSSS....',
    '...SSAAASS...',
    '..SATTATTAS..',
    '..SACCACCAS..',
    '..SATTATTAS..',
    '..SAGGAGGAS..',
    '..SABBABBAS..',
    '...SSAAASS...',
    '....SSSSS....',
    '.....S.S.....',
  ],
  // A caravel under crossed sails, as on blue-and-white tile panels.
  caravel: [
    'BTBTBTBTBTBTB',
    'T...S...S...T',
    'B...A...A...B',
    'T..SCS.SCS..T',
    'B..CCC.CCC..B',
    'T..SCS.SCS..T',
    'B...A...A...B',
    'T.AAAAAAAAA.T',
    'B..AGAGAGA..B',
    'T...AAAAA...T',
    'B.TT.TT.TT..B',
    'TTBTTBTTBTTBT',
    'BTBTBTBTBTBTB',
  ],
  // A lidded talavera jar painted in cobalt.
  talaveraJar: [
    '......S......',
    '....BBBBB....',
    '...BTTTTTB...',
    '....B...B....',
    '...BB.C.BB...',
    '..B..CCC..B..',
    '.B.G..C..G.B.',
    '.BGG.SSS.GGB.',
    '.B.G..C..G.B.',
    '..B..CCC..B..',
    '...BB.C.BB...',
    '....BBBBB....',
    '...AAAAAAA...',
  ],
  // A folding fan painted with waves and a red sun.
  fan: [
    '.............',
    '...AAAAAAA...',
    '.AABTBTBTBAA.',
    'ABTBTBTBTBTBA',
    'ABBBCCCCCBBBA',
    '.ASSCCCCCSSA.',
    '..ASSCCCSSA..',
    '...ASSSSSA...',
    '....AGAGA....',
    '.....AGA.....',
    '......A......',
    '.....SAS.....',
    '.............',
  ],
  // A brass astrolabe: the rete's star pointers over a ruled plate.
  astrolabe: [
    '.....SSS.....',
    '......S......',
    '....SSSSS....',
    '..SSTTTTTSS..',
    '.STTBBABBTTS.',
    '.STBCBABCBTS.',
    'STBBBAAABBBTS',
    'STAAAAGAAAATS',
    'STBBBAAABBBTS',
    '.STBCBABCBTS.',
    '.STTBBABBTTS.',
    '..SSTTTTTSS..',
    '....SSSSS....',
  ],
  // A Delftware flower vase with tulips in its spouts.
  tulipVase: [
    '..C...S...C..',
    '.CCC.SSS.CCC.',
    '..G...G...G..',
    '..GG..G..GG..',
    '..B..BBB..B..',
    '..BBBBBBBBB..',
    '...B.....B...',
    '..B..TTT..B..',
    '..B.TBBBT.B..',
    '..B..TTT..B..',
    '...B.....B...',
    '....BBBBB....',
    '...AAAAAAA...',
  ],
  // A painted elephant under a howdah, as in Rajput miniatures.
  elephant: [
    '.......SSS...',
    '......CCCCC..',
    '..AAAAAAAAAA.',
    '.AAAAGGGGGGAA',
    '.ATAAGSGSGSAA',
    '.ACAAGGGGGGAA',
    '.AA.AGSGSGSA.',
    '.A..AAAAAAAA.',
    '.A..AA....AA.',
    '.AA.AA....AA.',
    '....AA....AA.',
    '...BBBBBBBBB.',
    '.............',
  ],
  // A pharaoh's mask: striped headdress, gold face and a broad collar.
  mask: [
    '....SBSBS....',
    '...SBSSSBS...',
    '..SBSSSSSBS..',
    '..BSACSCASB..',
    '.SBSSSSSSSBS.',
    '.BSSSSCSSSSB.',
    'SBSSSCCCSSSBS',
    'BSBSSSSSSSBSB',
    'SBSBTTTTTBSBS',
    'BSBTGTGTGTBSB',
    'SBTCTCTCTCTBS',
    '.BTGTGTGTGTB.',
    '...TTTBTTT...',
  ],
  // The central medallion of a Persian carpet.
  medallion: [
    'CBCBCBCBCBCBC',
    'B.....S.....B',
    'C....SAS....C',
    'B...SATAS...B',
    'C..SATGTAS..C',
    'B.SATGBGTAS.B',
    'CSATGBSBGTASC',
    'B.SATGBGTAS.B',
    'C..SATGTAS..C',
    'B...SATAS...B',
    'C....SAS....C',
    'B.....S.....B',
    'CBCBCBCBCBCBC',
  ],
  // An Inca tunic: chequered body under a red stepped yoke.
  unku: [
    '.CCCC...CCCC.',
    '.SCCCC.CCCCS.',
    '.ASCCCCCCCSA.',
    '.SASCCCCCSAS.',
    '.ASASCCCSASA.',
    '.SASASCSASAS.',
    '.ASASASASASA.',
    '.SASASASASAS.',
    '.ASASASASASA.',
    '.SASASASASAS.',
    '.GTGTGTGTGTG.',
    '.TGTGTGTGTGT.',
    '.BBBBBBBBBBB.',
  ],
};

export interface ArtifactMosaic {
  readonly rows: string[];
  readonly palette: TileColor[];
}

/** Digit rows and palette for a drawing; colours are numbered in order of first use. */
export function artifactMosaic(id: ArtifactId): ArtifactMosaic {
  const palette: TileColor[] = [];
  const rows = DRAWINGS[id].map((row) =>
    [...row]
      .map((letter) => {
        const color = LETTER[letter];
        if (!color) return '.';
        let index = palette.indexOf(color);
        if (index < 0) index = palette.push(color) - 1;
        return String(index + 1);
      })
      .join(''),
  );
  return { rows, palette };
}

export function artifactDrawing(id: ArtifactId): readonly string[] {
  return DRAWINGS[id];
}
