import { PALETTE } from './theme';
import { rosette } from './ornament';

/**
 * Hand-drawn icon set on a 32-unit grid. Shapes are chunky and slightly rounded, like
 * glaze painted with a brush, rather than thin pictogram strokes.
 */
const stroke = (d: string, width = 3.4): string =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Two beamed notes, shared by the music on and off icons. */
const MUSIC_NOTES =
  '<path d="M12 9.5 L26 6 V10.5 L12 14 Z" fill="currentColor"/>' +
  stroke('M12 24 V9.5 M26 21 V6', 3) +
  '<ellipse cx="8.6" cy="24" rx="4.2" ry="3.3" fill="currentColor" transform="rotate(-18 8.6 24)"/>' +
  '<ellipse cx="22.6" cy="21" rx="4.2" ry="3.3" fill="currentColor" transform="rotate(-18 22.6 21)"/>';

const ICONS = {
  back: stroke('M19.5 6.5 L10 16 L19.5 25.5', 4),
  close: stroke('M9 9 L23 23 M23 9 L9 23', 4),
  check: stroke('M7.5 16.5 L13.5 22.5 L24.5 9.5', 4),
  play: '<path d="M11 6.8 Q9 5.7 9 8 V24 Q9 26.3 11 25.2 L25 17.6 Q27 16 25 14.4 Z" fill="currentColor"/>',
  pause:
    '<rect x="8" y="6.5" width="5.6" height="19" rx="2.6" fill="currentColor"/><rect x="18.4" y="6.5" width="5.6" height="19" rx="2.6" fill="currentColor"/>',
  gear: (() => {
    const petals = Array.from({ length: 8 }, (_, i) => {
      const a = (Math.PI / 4) * i;
      return `<circle cx="${(16 + 10.4 * Math.cos(a)).toFixed(2)}" cy="${(16 + 10.4 * Math.sin(a)).toFixed(2)}" r="3.6" fill="currentColor"/>`;
    }).join('');
    return `${petals}<circle cx="16" cy="16" r="9.6" fill="currentColor"/><circle cx="16" cy="16" r="3.8" class="accent"/>`;
  })(),
  /** A two-handled cup on a stepped foot. */
  trophy:
    '<path d="M10 5.5 H22 V12 Q22 19 16 19.5 Q10 19 10 12 Z" fill="currentColor"/>' +
    stroke('M10 8 H6.5 Q6 13.5 10.5 14.5 M22 8 H25.5 Q26 13.5 21.5 14.5', 2.6) +
    '<path d="M14.2 19 H17.8 L18.6 23.5 H13.4 Z M10.5 23.5 H21.5 V27 H10.5 Z" fill="currentColor"/>',
  /** An eight-pointed star in saffron: a run of triples. */
  spark: `<path d="M16 2.5 L19.2 10.3 L27.5 8.5 L21.7 14.8 L27.5 21.5 L19.2 19.7 L16 27.5 L12.8 19.7 L4.5 21.5 L10.3 14.8 L4.5 8.5 L12.8 10.3 Z" fill="${PALETTE.saffron}" stroke="${PALETTE.navy}" stroke-width="1.4" stroke-linejoin="round"/>`,
  /** A glazed lightning spark: one point of energy. */
  energy: `<path d="M18.6 2.8 L6.8 17.6 Q6 18.8 7.4 18.8 H14.2 L11.6 28.4 Q11.4 29.6 12.4 28.6 L25.2 13.6 Q26 12.4 24.6 12.4 H17.8 L20.2 3.6 Q20.4 2.2 18.6 2.8 Z" fill="${PALETTE.turquoise}" stroke="${PALETTE.navy}" stroke-width="1.6" stroke-linejoin="round"/><path d="M17.4 6.6 L10.6 15.6 H13.2" fill="none" stroke="${PALETTE.white}" stroke-opacity="0.75" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  coin: `<circle cx="16" cy="16" r="13" fill="${PALETTE.saffron}"/><circle cx="16" cy="16" r="10" fill="none" stroke="${PALETTE.navy}" stroke-opacity="0.35" stroke-width="1.6"/>${rosette(16, 16, 9, PALETTE.white, PALETTE.coral)}`,
  undo: `${stroke('M11 12.5 H19.5 A6.8 6.8 0 0 1 19.5 26 H12')}<path d="M5.5 12.5 L12.5 6.5 V18.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>`,
  shuffle: `${stroke('M5 10 H10 Q15 10 17 16 Q19 22 24 22 H25')}${stroke('M5 22 H10 Q13 22 14.5 19 M17.5 13 Q19 10 24 10 H25')}<path d="M24 5.5 L29 10 L24 14.5 Z M24 17.5 L29 22 L24 26.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
  extraSlot:
    '<path d="M4 15 H28 L25.5 25.5 Q25 27 23.5 27 H8.5 Q7 27 6.5 25.5 Z" fill="currentColor"/><rect x="8.5" y="18" width="4.4" height="5.5" rx="1.2" class="accent"/><rect x="13.8" y="18" width="4.4" height="5.5" rx="1.2" class="accent"/><rect x="19.1" y="18" width="4.4" height="5.5" rx="1.2" class="accent"/>' +
    stroke('M16 3.5 V11.5 M12 7.5 H20', 3.2),
  masterHand:
    '<path d="M21.5 4.5 Q24 2.5 26 4.5 Q28 6.5 25.6 9 L15.5 19.5 L11 15 Z" fill="currentColor"/><path d="M10 16 L14.6 20.6 Q13 26.5 6.5 27.5 Q5 27.7 5.4 26.3 Q7 22 7.6 19.2 Q8 16.6 10 16 Z" class="accent-strong"/><circle cx="24.5" cy="22.5" r="2.4" class="accent-strong"/>',
  album:
    '<path d="M6 6.5 Q6 4.5 8 4.5 H24 Q26 4.5 26 6.5 V27.5 L22 25 L18 27.5 V4.5" fill="currentColor"/><rect x="6" y="4.5" width="20" height="23" rx="2.5" fill="currentColor"/>' +
    rosette(16, 15, 8, PALETTE.creamLight, PALETTE.coral),
  calendar:
    '<rect x="4.5" y="6.5" width="23" height="21" rx="3.5" fill="currentColor"/><rect x="9" y="3.5" width="3.4" height="7" rx="1.7" class="accent-strong"/><rect x="19.6" y="3.5" width="3.4" height="7" rx="1.7" class="accent-strong"/>' +
    rosette(16, 18.5, 8, PALETTE.creamLight, PALETTE.saffron),
  bazaar:
    '<path d="M3.5 11 L7 4.5 H25 L28.5 11 Z" fill="currentColor"/><path d="M3.5 11 Q5.7 15 8 11 Q10.3 15 12.6 11 Q14.9 15 17.2 11 Q19.5 15 21.8 11 Q24.1 15 26.4 11 Q27.6 13.4 28.5 11" class="accent-strong"/><rect x="6" y="14" width="20" height="13" rx="2" fill="currentColor"/><rect x="12.5" y="18" width="7" height="9" rx="3.5" class="accent"/>',
  city: '<path d="M7 27 V17 Q7 9 16 8.5 Q25 9 25 17 V27 Z" fill="currentColor"/><rect x="26" y="6" width="3.2" height="21" rx="1.2" fill="currentColor"/><path d="M27.6 2.5 L29.6 6.2 H25.6 Z" fill="currentColor"/><rect x="13.2" y="18" width="5.6" height="9" rx="2.8" class="accent"/><path d="M16 4 V8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  lock:
    '<rect x="6.5" y="14" width="19" height="14" rx="3.5" fill="currentColor"/>' +
    stroke('M10.5 14 V10.5 Q10.5 5 16 5 Q21.5 5 21.5 10.5 V14', 3.4) +
    '<circle cx="16" cy="20.5" r="2.2" class="accent"/>',
  /** A flame in coral with a saffron heart: the master's streak. */
  flame: `<path d="M16 2.8 Q17.4 8.6 22.2 12.2 Q26.6 15.8 26 21 Q25 28.6 16 29 Q7 28.6 6.2 21.2 Q5.8 16.4 9.4 12.6 Q10.2 15.8 12.6 16.6 Q11.8 9.4 16 2.8 Z" fill="${PALETTE.coral}" stroke="${PALETTE.navy}" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 15.5 Q17.6 19 20 20.8 Q21.8 22.4 21.2 24.6 Q20.2 27.4 16 27.5 Q11.8 27.4 11 24.6 Q10.4 21.8 13.4 19.6 Q15.2 18.2 16 15.5 Z" fill="${PALETTE.saffron}"/>`,
  /** A wooden chest with a brass lock: stars fill it. */
  chest: `<path d="M4.5 14.5 H27.5 V25 Q27.5 27.5 25 27.5 H7 Q4.5 27.5 4.5 25 Z" fill="${PALETTE.coral}" stroke="${PALETTE.navy}" stroke-width="1.6" stroke-linejoin="round"/><path d="M4.5 14.5 Q4.5 6 12 5.5 H20 Q27.5 6 27.5 14.5 Z" fill="${PALETTE.coral}" stroke="${PALETTE.navy}" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 6.2 V27.5 M22.5 6.2 V27.5" stroke="${PALETTE.saffron}" stroke-width="2.4"/><rect x="12.6" y="11.6" width="6.8" height="7.6" rx="1.6" fill="${PALETTE.saffron}" stroke="${PALETTE.navy}" stroke-width="1.4"/><circle cx="16" cy="15" r="1.3" fill="${PALETTE.navy}"/>`,
  /** A wrapped gift with a bow: the daily gift. */
  gift: `<rect x="5.5" y="13" width="21" height="14.5" rx="2" fill="${PALETTE.turquoise}" stroke="${PALETTE.navy}" stroke-width="1.6"/><rect x="4" y="10" width="24" height="5.5" rx="1.6" fill="${PALETTE.turquoise}" stroke="${PALETTE.navy}" stroke-width="1.6"/><rect x="14" y="10" width="4" height="17.5" fill="${PALETTE.saffron}"/><path d="M16 10 Q11 2.5 7.6 5.6 Q5.6 8.2 10 10 Z M16 10 Q21 2.5 24.4 5.6 Q26.4 8.2 22 10 Z" fill="${PALETTE.saffron}" stroke="${PALETTE.navy}" stroke-width="1.4" stroke-linejoin="round"/>`,
  restart: `${stroke('M24.5 12 A9.5 9.5 0 1 0 25.5 19')}<path d="M27.5 4.5 V13.5 H18.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
  sound:
    '<path d="M5 12.5 H10 L17 6.5 V25.5 L10 19.5 H5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
    stroke('M21 11.5 Q24 16 21 20.5 M24.5 8 Q30 16 24.5 24', 3),
  soundOff:
    '<path d="M5 12.5 H10 L17 6.5 V25.5 L10 19.5 H5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
    stroke('M21.5 12 L28.5 20 M28.5 12 L21.5 20', 3),
  music: MUSIC_NOTES,
  musicOff: MUSIC_NOTES + stroke('M5.5 5.5 L26.5 26.5', 3.2),
} as const;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName, className = ''): string {
  return `<svg class="icon ${className}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
}
