import type { CityId } from '../../core/meta';

/**
 * Where someone steps out of each city: the gate or door they come from (in scene units of
 * the 320 x 190 city drawing), the piece that has to be built for that door to exist, and
 * the stroll they take, chosen so it crosses open ground rather than a stall or the water.
 */
export interface CityWalk {
  readonly piece: number;
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

export const CITY_WALKS: Readonly<Record<CityId, CityWalk>> = {
  // Out of the Scaean gate, towards the horse on the plain.
  troy: { piece: 1, x: 160, y: 158, dx: 12, dy: 24 },
  // Through the arch and along the street below the theatre.
  ephesus: { piece: 4, x: 154, y: 158, dx: -46, dy: 8 },
  // Out along the pier.
  byzantium: { piece: 10, x: 276, y: 152, dx: 26, dy: 0 },
  // Out of the madrasa portal into the square.
  konya: { piece: 1, x: 150, y: 158, dx: 4, dy: 26 },
  // From the castle gate along the quay.
  ottoman: { piece: 1, x: 37, y: 148, dx: 40, dy: 0 },
  fez: { piece: 3, x: 160, y: 158, dx: 30, dy: 4 },
  lisbon: { piece: 3, x: 174, y: 152, dx: 22, dy: 0 },
  // From the cathedral door along its terrace.
  puebla: { piece: 5, x: 157, y: 136, dx: -28, dy: 0 },
  // Under the torii and down the path.
  kyoto: { piece: 3, x: 190, y: 158, dx: 0, dy: 16 },
  samarkand: { piece: 1, x: 160, y: 158, dx: -36, dy: 0 },
  // Across the canal bridge.
  delft: { piece: 6, x: 124, y: 142, dx: 70, dy: 0 },
  jaipur: { piece: 2, x: 61, y: 158, dx: 22, dy: 0 },
  cairo: { piece: 6, x: 38, y: 158, dx: 40, dy: 2 },
  // Across the bridge of thirty-three arches.
  isfahan: { piece: 6, x: 40, y: 156.5, dx: 100, dy: 0 },
  cusco: { piece: 2, x: 126, y: 151, dx: 20, dy: 9 },
  // Out of Galla Placidia's tomb towards the mosaic bench.
  ravenna: { piece: 4, x: 161, y: 158, dx: 22, dy: 8 },
  // Down the street at the foot of the Albaicín.
  granada: { piece: 5, x: 96, y: 156, dx: 40, dy: 0 },
  // Out of the pavilion onto the square.
  yogyakarta: { piece: 3, x: 141, y: 150, dx: -24, dy: 8 },
};
