import { playIntroSound } from './introSound';
import { GLAZE, LETTER, TULIP, type GlazeName } from './logoMosaic';
import { WORDMARK } from './wordmarkGlyphs';

/*
 * The opening of the game, played once each time the app starts: on the icon's cobalt sky
 * the tulip mosaic is laid tile by tile into its gold frame, a glint runs over the glaze,
 * and the name rises letter by letter. Then the curtain lifts onto the home screen, which
 * the app has already drawn underneath.
 *
 * Everything moves with transform and opacity only, so the phone's compositor plays it even
 * while the app builds the home screen. A tap anywhere skips ahead to the curtain.
 */

/** When each part starts and how long it runs, in ms. */
export const INTRO_TIMING = {
  sky: 0,
  frame: 260,
  tiles: 420,
  tileStep: 42,
  tile: 440,
  glint: 1380,
  word: 1180,
  wordStep: 48,
  rule: 1700,
  leave: 2650,
  fade: 480,
  /** With reduced motion: the finished mark, held, then a plain fade. */
  still: 1100,
} as const;

const PANEL = 676;
const BORDER = PANEL * 0.08;
const INNER = PANEL - BORDER * 2;
const CELL = INNER / TULIP.length;
const TILE = CELL * 0.88;
const LIP = TILE * 0.1;

const f1 = (n: number): string => n.toFixed(1);

function gradients(): string {
  return (Object.entries(GLAZE) as [GlazeName, (typeof GLAZE)[GlazeName]][])
    .map(
      ([name, g]) =>
        `<linearGradient id="intro-glaze-${name}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${g.light}"/><stop offset="1" stop-color="${g.base}"/></linearGradient>`,
    )
    .join('');
}

/** The tiles, each in its own group with its start time, laid in a diagonal wave. */
function tiles(): string {
  const out: string[] = [];
  const radius = TILE * 0.2;
  TULIP.forEach((row, r) => {
    [...row].forEach((letter, c) => {
      const name = LETTER[letter] ?? 'ground';
      const glaze = GLAZE[name];
      const x = BORDER + c * CELL + (CELL - TILE) / 2;
      const y = BORDER + r * CELL + (CELL - TILE) / 2 - LIP / 2;
      // Coloured tiles land a beat after the cream ground around them, so the tulip "blooms".
      const delay =
        INTRO_TIMING.tiles + (r + c) * INTRO_TIMING.tileStep + (name === 'ground' ? 0 : 90);
      const shine = name === 'ground' ? 0.3 : 0.5;
      out.push(
        `<g class="intro-tile" style="--d:${delay}ms">` +
          `<rect x="${f1(x)}" y="${f1(y + LIP)}" width="${f1(TILE)}" height="${f1(TILE)}" rx="${f1(radius)}" fill="${glaze.side}"/>` +
          `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(TILE)}" height="${f1(TILE)}" rx="${f1(radius)}" fill="url(#intro-glaze-${name})"/>` +
          `<ellipse cx="${f1(x + TILE * 0.34)}" cy="${f1(y + TILE * 0.25)}" rx="${f1(TILE * 0.24)}" ry="${f1(TILE * 0.09)}" transform="rotate(-28 ${f1(x + TILE * 0.34)} ${f1(y + TILE * 0.25)})" fill="#ffffff" opacity="${shine}"/>` +
          `</g>`,
      );
    });
  });
  return out.join('');
}

/** The gold frame with its cobalt band and grout bed, as on the icon. */
function mosaic(): string {
  const round = PANEL * 0.12;
  const band = BORDER * 0.22;
  return (
    `<svg class="intro-mosaic" viewBox="0 0 ${PANEL} ${PANEL + 24}" aria-hidden="true">` +
    `<defs>${gradients()}` +
    `<linearGradient id="intro-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a0"/><stop offset="0.5" stop-color="#f2c35a"/><stop offset="1" stop-color="#b9801f"/></linearGradient>` +
    `<clipPath id="intro-bed"><rect x="${f1(BORDER)}" y="${f1(BORDER)}" width="${f1(INNER)}" height="${f1(INNER)}" rx="${f1(round * 0.4)}"/></clipPath>` +
    `<linearGradient id="intro-glint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `</defs>` +
    `<g class="intro-frame">` +
    `<rect y="22" width="${PANEL}" height="${PANEL}" rx="${round}" fill="#b9801f"/>` +
    `<rect width="${PANEL}" height="${PANEL}" rx="${round}" fill="url(#intro-gold)"/>` +
    `<rect x="${f1(BORDER * 0.36)}" y="${f1(BORDER * 0.36)}" width="${f1(PANEL - BORDER * 0.72)}" height="${f1(PANEL - BORDER * 0.72)}" rx="${f1(round * 0.78)}" fill="none" stroke="#fff6d8" stroke-width="4" opacity="0.7"/>` +
    `<rect x="${f1(BORDER - band)}" y="${f1(BORDER - band)}" width="${f1(INNER + band * 2)}" height="${f1(INNER + band * 2)}" rx="${f1(round * 0.5)}" fill="#2448a2"/>` +
    `<rect x="${f1(BORDER)}" y="${f1(BORDER)}" width="${f1(INNER)}" height="${f1(INNER)}" rx="${f1(round * 0.4)}" fill="#d9c8a2"/>` +
    `</g>` +
    tiles() +
    `<g clip-path="url(#intro-bed)"><rect class="intro-glint" x="${f1(-PANEL * 0.5)}" y="-40" width="${f1(PANEL * 0.4)}" height="${PANEL + 80}" fill="url(#intro-glint)" transform="skewX(-18)"/></g>` +
    `</svg>`
  );
}

/** The name, one outline per letter, white then gold, in the icon's game-title style. */
function wordmark(): string {
  const pad = 12;
  const { width, top, bottom } = WORDMARK;
  const letters = WORDMARK.glyphs
    .map((g, i) => {
      const delay = INTRO_TIMING.word + i * INTRO_TIMING.wordStep;
      return `<path class="intro-letter" style="--d:${delay}ms;transform-origin:${g.x}px 0" d="${g.d}" fill="url(#intro-word-${g.word})"/>`;
    })
    .join('');
  return (
    `<svg class="intro-word" viewBox="${-pad} ${f1(top - pad)} ${f1(width + pad * 2)} ${f1(bottom - top + pad * 2.6)}" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="intro-word-0" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="#ffffff"/><stop offset="1" stop-color="#e9dcc0"/></linearGradient>` +
    `<linearGradient id="intro-word-1" x1="0" y1="0" x2="0" y2="1"><stop offset="0.2" stop-color="#ffe7a0"/><stop offset="0.75" stop-color="#f2c35a"/><stop offset="1" stop-color="#e19a2c"/></linearGradient>` +
    `</defs>` +
    `<g stroke="#0e1634" stroke-width="13" stroke-linejoin="round" paint-order="stroke">${letters}</g>` +
    `</svg>`
  );
}

/** A four-pointed glint, as on the icon. */
function sparkle(cls: string): string {
  return `<svg class="intro-sparkle ${cls}" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0 -10 Q1.4 -1.4 10 0 Q1.4 1.4 0 10 Q-1.4 1.4 -10 0 Q-1.4 -1.4 0 -10 Z"/></svg>`;
}

/** The intro's content: sky, mosaic, sparkles, name and the gold rule under it. */
export function introMarkup(): string {
  return (
    `<div class="intro-sky"><div class="intro-rays"></div></div>` +
    `<div class="intro-stage">` +
    `<div class="intro-glow"></div>` +
    `<div class="intro-mark">${mosaic()}${sparkle('a')}${sparkle('b')}${sparkle('c')}</div>` +
    wordmark() +
    `<div class="intro-rule"><span></span><i></i><span></span></div>` +
    `</div>`
  );
}

export interface IntroOptions {
  readonly reducedMotion: boolean;
  /** Sound volume 0..1 from the settings; 0 (sound off) keeps the intro silent. */
  readonly volume?: number;
}

/**
 * Plays the intro over the page and resolves once it has gone. The returned promise never
 * rejects: whatever happens, the game underneath is shown.
 */
export function playIntro(host: HTMLElement, options: IntroOptions): Promise<void> {
  const el = document.createElement('div');
  el.className = `intro${options.reducedMotion ? ' still' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  el.dataset.testid = 'intro';
  el.innerHTML = introMarkup();
  host.appendChild(el);

  // The sound follows the moving picture, so the still version stays silent.
  const sound = options.reducedMotion ? null : playIntroSound(options.volume ?? 0);

  return new Promise((resolve) => {
    let leaving = false;
    let done = false;
    const timers: number[] = [];
    const finish = (): void => {
      if (done) return;
      done = true;
      timers.forEach((t) => window.clearTimeout(t));
      el.remove();
      resolve();
    };
    const leave = (): void => {
      if (leaving) return;
      leaving = true;
      el.classList.add('leaving');
      // The fade's own end, with a timer behind it in case no animation event comes.
      el.addEventListener('animationend', (e) => e.target === el && finish());
      timers.push(window.setTimeout(finish, INTRO_TIMING.fade + 150));
    };
    el.addEventListener('pointerdown', () => {
      sound?.stop();
      leave();
    });
    timers.push(
      window.setTimeout(leave, options.reducedMotion ? INTRO_TIMING.still : INTRO_TIMING.leave),
    );
  });
}
