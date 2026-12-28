import type { TileColor } from '../../core/colors';
import {
  crackLeft,
  openSegments,
  sealLeft,
  triplesDone,
  waitingColors,
  type GameEvent,
  type GameState,
  type TileRef,
  type Transition,
} from '../../core/game';
import { isVeiled } from '../../core/level';
import { triplePoints } from '../../core/score';
import { isSegmentPainted } from '../../core/reveal';
import { cellCenter, cellGeometry, MosaicLayer, type MosaicSource } from '../../ui/art/mosaicArt';
import { roundRectPath } from '../../ui/art/shapes';
import { TileArt } from '../../ui/art/tileArt';
import { FONT_FAMILY, mix, PALETTE, tileShades, withAlpha } from '../../ui/theme';
import { computeGameLayout, VISIBLE_LOWER_LAYERS, type GameLayout, type Point } from './layout';
import {
  countdownSpot,
  drawBuriedMarker,
  drawCountdown,
  drawCracks,
  drawGoldRim,
  drawMystery,
  drawSeal,
} from './markArt';
import { Particles } from './particles';
import { ease, quadraticPoint } from './tween';

const WAX_BITS = ['#a8322a', '#d9574a'] as const;
const GOLD_BITS = ['#e9b949', '#fff1c2'] as const;

export type ViewCue =
  'tap' | 'land' | 'triple' | 'combo' | 'danger' | 'paint' | 'win' | 'fail' | 'booster';

export interface GameViewOptions {
  readonly canvas: HTMLCanvasElement;
  readonly colorblind: boolean;
  readonly nextLabel: string;
  /** Floating text for a run of triples, e.g. "Combo x3". */
  readonly comboLabel: (count: number) => string;
  /** Screen shake on big moments; off for players who turn it off or reduce motion. */
  readonly shake: boolean;
  /** `strength` grows with the combo count for 'combo'. */
  readonly onCue: (cue: ViewCue, strength?: number) => void;
  /** Running total of triple points this attempt, after every triple. */
  readonly onScore?: (points: number) => void;
  /** Gold tiles finished in a triple, as they are finished. */
  readonly onGold?: (count: number) => void;
  /** The coin label for gold tiles, e.g. "+6 coins". */
  readonly goldLabel?: (count: number) => string;
}

interface Popup {
  readonly kind: 'combo' | 'points';
  readonly text: string;
  /** For a combo: its count, which picks the ribbon's colour. */
  readonly level?: number;
  readonly x: number;
  readonly y: number;
  readonly start: number;
  readonly color: string;
}

interface Motion {
  readonly from: Point;
  readonly fromSize: number;
  readonly toSize: number;
  readonly lift: number;
  readonly start: number;
  readonly duration: number;
  readonly arc: boolean;
  readonly onLand?: () => void;
}

interface TileSprite {
  readonly id: number;
  readonly color: number;
  readonly gold: boolean;
  x: number;
  y: number;
  size: number;
  target: Point;
  motion: Motion | null;
  landedAt: number;
  rotation: number;
  grouped: boolean;
}

type GroupPhase = 'gather' | 'merge' | 'fly';

interface ResolveGroup {
  readonly sprites: TileSprite[];
  readonly color: number;
  readonly cells: readonly number[];
  phase: GroupPhase;
  phaseStart: number;
  origins: Point[];
  mergePoint: Point;
  originSize: number;
}

const FLIGHT_MS = 300;
const RETURN_MS = 340;
const SLIDE_MS = 150;
const LAND_SQUASH_MS = 170;
const MERGE_MS = 200;
const FLY_TO_MOSAIC_MS = 520;
const PAINT_STAGGER_MS = 30;
const PAINT_POP_MS = 240;
const SHUFFLE_MS = 520;
const SHUFFLE_STAGGER = 0.04;
const SHAKE_MS = 460;
const FINALE_MS = 1000;
const CAPACITY_POP_MS = 400;
const BASKET_TILE_RATIO = 0.86;
const FLIGHT_LIFT = 60;
const MAX_FRAME_SECONDS = 0.05;
const HINT_INSET = 14;
/** Each step of a combo has its glaze: turquoise, cobalt, saffron, then coral. */
function comboColor(count: number): string {
  if (count >= 5) return PALETTE.coral;
  if (count === 4) return PALETTE.saffron;
  if (count === 3) return PALETTE.cobalt;
  return PALETTE.turquoise;
}

/** Triples that lift off within this long of each other build a combo. */
const COMBO_WINDOW_MS = 3200;
const POPUP_MS = 1000;
/** A touched tile sinks to this size until the finger lifts (or slides away). */
const PRESSED_SCALE = 0.9;
/** The hourglass turns over this fast once the combo window has run out. */
const HOURGLASS_FLIP_MS = 650;
const HOURGLASS_REFILL_MS = 220;
/** Largest shake offset in CSS pixels, reached at full trauma. */
const SHAKE_MAX_PX = 11;
const SHAKE_MAX_RAD = 0.018;
/** Trauma lost per second; shake strength is trauma squared, so it eases out. */
const TRAUMA_DECAY = 1.7;
const TRAUMA = {
  triple: 0.32,
  comboStep: 0.1,
  danger: 0.3,
  booster: 0.36,
  win: 0.5,
  fail: 0.95,
} as const;

/**
 * Canvas renderer for one level. Core transitions are applied instantly; the view
 * keeps its own sprites and catches up visually, so input never waits on animation.
 */
export class GameView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tiles = new TileArt();
  private readonly particles = new Particles();
  private readonly sprites = new Map<number, TileSprite>();
  private readonly paintStart = new Map<number, number>();
  private readonly hiddenBoardTiles = new Set<number>();
  private basketOrder: TileSprite[] = [];
  private groups: ResolveGroup[] = [];
  private layout: GameLayout | null = null;
  private source: MosaicSource;
  private oldStacks: readonly (readonly TileRef[])[] | null = null;
  private shuffleStart = -Infinity;
  private shakeStart = -Infinity;
  private failCuePending = false;
  private finaleStart: number | null = null;
  private capacityPopStart = -Infinity;
  private hintStack = -1;
  /** The stack under a finger that has not lifted yet; its top tile sinks a little. */
  private pressedStack = -1;
  /** A sealed stack that was tapped wiggles its seal for a moment. */
  private nudgedStack = -1;
  private nudgeStart = -Infinity;
  private trauma = 0;
  private combo = 0;
  private best = 0;
  private tripleTotal = 0;
  private lastTripleAt = -Infinity;
  /** While the game is paused the combo clock stands still; why it is held, and since when. */
  private readonly holds = new Set<string>();
  private heldAt: number | null = null;
  private popups: Popup[] = [];
  private wasInDanger = false;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly mosaicLayer = new MosaicLayer();
  private now = 0;
  private lastFrame = 0;
  private lastPaintCue = 0;
  private frame = 0;
  private destroyed = false;
  private settleWaiters: (() => void)[] = [];

  constructor(
    private state: GameState,
    private readonly options: GameViewOptions,
  ) {
    const ctx = options.canvas.getContext('2d');
    if (!ctx) throw new Error('2d canvas unavailable');
    this.ctx = ctx;
    this.tiles.setColorblind(options.colorblind);
    this.source = mosaicSource(state);
    this.markPaintedCells();
  }

  /** Lower tiles lie face down from Samarkand on. */
  private get veiled(): boolean {
    return isVeiled(this.state.level.definition);
  }

  private get palette(): readonly TileColor[] {
    return this.state.level.definition.palette;
  }

  reset(state: GameState): void {
    this.state = state;
    this.source = mosaicSource(state);
    this.sprites.clear();
    this.basketOrder = [];
    this.groups = [];
    this.paintStart.clear();
    this.hiddenBoardTiles.clear();
    this.oldStacks = null;
    this.shuffleStart = -Infinity;
    this.shakeStart = -Infinity;
    this.failCuePending = false;
    this.finaleStart = null;
    this.trauma = 0;
    this.combo = 0;
    this.best = 0;
    this.tripleTotal = 0;
    this.lastTripleAt = -Infinity;
    this.popups = [];
    this.wasInDanger = false;
    this.particles.clear();
    this.markPaintedCells();
    this.relayout();
  }

  /** Adds shake; strength is clamped so stacked events never throw the board off screen. */
  private kick(amount: number): void {
    if (!this.options.shake) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  resize(width: number, height: number, dpr: number): void {
    if (width === this.width && height === this.height && dpr === this.dpr) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.options.canvas.width = Math.round(width * dpr);
    this.options.canvas.height = Math.round(height * dpr);
    this.tiles.setPixelRatio(dpr);
    this.relayout();
  }

  setColorblind(enabled: boolean): void {
    this.tiles.setColorblind(enabled);
    this.invalidate();
  }

  /** Triple points so far; the scene adds the finishing bonuses. */
  get score(): number {
    return this.tripleTotal;
  }

  /** The current run of quick triples. */
  get runningCombo(): number {
    return this.combo;
  }

  /** Longest run of quick triples this attempt. */
  get bestCombo(): number {
    return this.best;
  }

  setPressed(stackIndex: number): void {
    if (this.pressedStack === stackIndex) return;
    this.pressedStack = stackIndex;
    this.invalidate();
  }

  setHint(stackIndex: number): void {
    this.hintStack = stackIndex;
    this.invalidate();
  }

  destroy(): void {
    this.destroyed = true;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.flushSettled();
  }

  private markPaintedCells(): void {
    for (const segment of this.state.level.segments) {
      if (!isSegmentPainted(segment, this.state.paintedPerColor)) continue;
      for (const cell of segment.cells) this.paintStart.set(cell, -Infinity);
    }
  }

  private relayout(): void {
    if (this.width === 0 || this.height === 0) return;
    const { board } = this.state.level.definition;
    this.layout = computeGameLayout({
      width: this.width,
      height: this.height,
      boardColumns: board.columns,
      boardRows: board.rows,
      capacity: this.state.capacity,
      showNext: this.state.mode === 'orderedReveal',
    });
    this.retargetBasket(true);
    this.invalidate();
  }

  // ---- geometry ----------------------------------------------------------------

  private stackTop(layout: GameLayout, stackIndex: number): Point {
    const stack = this.state.level.definition.board.stacks[stackIndex];
    return stack ? layout.stackCenter(stack.column, stack.row) : { x: 0, y: 0 };
  }

  /** Bottom edge for coaching text: inside the mosaic frame, clear of the strip and stacks. */
  hintBottom(): number {
    if (!this.layout) return 0;
    const { mosaic } = this.layout;
    return mosaic.y + mosaic.size - HINT_INSET;
  }

  /** The basket's frame in CSS pixels of the canvas, for the first lessons. */
  basketBox(): { x: number; y: number; w: number; h: number } | null {
    return this.layout ? { ...this.layout.basket } : null;
  }

  /** Centre of a stack's top tile in CSS pixels of the canvas, or null when it is empty. */
  tapPoint(stackIndex: number): Point | null {
    if (!this.layout || !this.state.stacks[stackIndex]?.length) return null;
    return this.stackTop(this.layout, stackIndex);
  }

  hitStack(x: number, y: number): number {
    const layout = this.layout;
    if (!layout) return -1;
    const reachX = layout.tile * 0.62;
    const reachTop = layout.tile * 0.5 + 6;
    const reachBottom = reachTop + layout.peek * VISIBLE_LOWER_LAYERS;
    let best = -1;
    let bestDistance = Infinity;
    this.state.stacks.forEach((stack, index) => {
      if (stack.length === 0) return;
      const center = this.stackTop(layout, index);
      const dx = x - center.x;
      const dy = y - center.y;
      if (Math.abs(dx) > reachX || dy < -reachTop || dy > reachBottom) return;
      const distance = Math.hypot(dx, dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return best;
  }

  private basketTileSize(layout: GameLayout): number {
    return layout.slot * BASKET_TILE_RATIO;
  }

  private slotPoint(layout: GameLayout, index: number): Point {
    const centers = layout.slotCenters;
    const last = centers[centers.length - 1] ?? { x: 0, y: 0 };
    if (index < centers.length) return centers[index] ?? last;
    // A resolving triple can still sit in the tray for a moment while new tiles arrive.
    return { x: last.x, y: last.y - layout.slot * 0.3 * (index - centers.length + 1) };
  }

  private cellsCentroid(layout: GameLayout, cells: readonly number[]): Point {
    const geometry = cellGeometry(this.source, layout.mosaic);
    let x = 0;
    let y = 0;
    for (const index of cells) {
      const cell = this.state.level.cells[index];
      if (!cell) continue;
      const center = cellCenter(geometry, cell);
      x += center.x;
      y += center.y;
    }
    const count = Math.max(1, cells.length);
    return { x: x / count, y: y / count };
  }

  // ---- applying core transitions ---------------------------------------------

  apply(transition: Transition, previous: GameState): void {
    this.now = performance.now();
    this.state = transition.state;
    for (const event of transition.events) this.applyEvent(event, previous);
    if (triplesDone(transition.state) > triplesDone(previous)) this.burstOpenedSeals(previous);
    this.retargetBasket(false);
    const danger = this.inDanger();
    if (danger && !this.wasInDanger) {
      this.kick(TRAUMA.danger);
      this.options.onCue('danger');
    }
    this.wasInDanger = danger;
    this.invalidate();
  }

  private applyEvent(event: GameEvent, previous: GameState): void {
    switch (event.type) {
      case 'tilePicked':
        this.onTilePicked(event.tile, event.fromStack, event.basketIndex, previous);
        return;
      case 'tripleResolved':
        this.startGroup(
          this.basketSprites(event.tiles),
          event.color,
          this.segmentCells([event.segment]),
        );
        this.collectGold(event.tiles);
        return;
      case 'cracksMended':
        for (const tile of event.tiles)
          this.burstAtTile(tile, [PALETTE.white, PALETTE.saffron], 10);
        this.options.onCue('booster');
        return;
      case 'sealsBroken':
        for (const tile of event.tiles) this.burstAtTile(tile, [WAX_BITS[0], WAX_BITS[1]], 14);
        this.options.onCue('booster');
        return;
      case 'tripleWaiting':
      case 'won':
        return;
      case 'tileReturned':
        this.onTileReturned(event.tile, event.toStack);
        return;
      case 'boardShuffled':
        this.oldStacks = previous.stacks;
        this.shuffleStart = this.now;
        this.kick(TRAUMA.booster);
        this.options.onCue('booster');
        return;
      case 'capacityChanged':
        this.capacityPopStart = this.now;
        this.shakeStart = -Infinity;
        this.relayout();
        this.options.onCue('booster');
        return;
      case 'colorCleared': {
        const fromBoard = event.fromBoard.map(({ tile, stack }) =>
          this.boardSprite(tile, stack, previous),
        );
        const sprites = [...this.basketSprites(event.fromBasket), ...fromBoard];
        this.startGroup(sprites, event.color, this.segmentCells(event.segments));
        this.collectGold([...event.fromBasket, ...event.fromBoard.map((entry) => entry.tile)]);
        this.kick(TRAUMA.booster);
        this.options.onCue('booster');
        return;
      }
      case 'lost':
        this.shakeStart = this.now + FLIGHT_MS;
        this.failCuePending = true;
        if (event.reason === 'cracked') {
          for (const stack of this.state.stacks) {
            for (const tile of stack) {
              if (crackLeft(this.state, tile) <= 0) {
                this.burstAtTile(tile, [PALETTE.navy, PALETTE.sand, PALETTE.creamLight], 22);
              }
            }
          }
          this.kick(TRAUMA.danger);
        }
        return;
    }
  }

  /** Gold tiles in a finished triple pay out: a coin label rises and the score hears it. */
  private collectGold(tiles: readonly TileRef[]): void {
    const gold = tiles.filter((tile) => tile.gold).length;
    if (gold === 0 || !this.layout) return;
    const layout = this.layout;
    const sprite = tiles.map((tile) => this.sprites.get(tile.id)).find(Boolean);
    const at = sprite ?? { x: layout.basket.x + layout.basket.w / 2, y: layout.basket.y };
    this.particles.burst(at.x, at.y, [GOLD_BITS[0], GOLD_BITS[1]], 16, 260, layout.slot * 0.18);
    this.popups.push({
      kind: 'points',
      text: this.options.goldLabel?.(gold) ?? `+${gold}`,
      x: at.x,
      y: at.y - layout.slot * 0.9,
      start: this.now,
      color: GOLD_BITS[0],
    });
    this.options.onGold?.(gold);
  }

  /** Where a board tile is drawn right now, or null when it is not on the board. */
  private tilePoint(tile: TileRef): Point | null {
    if (!this.layout) return null;
    const layout = this.layout;
    for (let index = 0; index < this.state.stacks.length; index++) {
      const stack = this.state.stacks[index] ?? [];
      const position = stack.findIndex((t) => t.id === tile.id);
      if (position < 0) continue;
      const depth = Math.min(stack.length - 1 - position, VISIBLE_LOWER_LAYERS);
      const top = this.stackTop(layout, index);
      return { x: top.x, y: top.y + depth * layout.peek };
    }
    return null;
  }

  private burstAtTile(tile: TileRef, colors: readonly string[], count: number): void {
    const at = this.tilePoint(tile);
    if (!at || !this.layout) return;
    this.particles.burst(at.x, at.y, colors, count, 240, this.layout.tile * 0.16);
  }

  /** A seal that a triple just opened bursts into wax crumbs. */
  private burstOpenedSeals(previous: GameState): void {
    let opened = false;
    for (const stack of this.state.stacks) {
      for (const tile of stack) {
        if (tile.seal === undefined) continue;
        if (sealLeft(previous, tile) > 0 && sealLeft(this.state, tile) === 0) {
          this.burstAtTile(tile, [WAX_BITS[0], WAX_BITS[1], PALETTE.saffron], 18);
          opened = true;
        }
      }
    }
    if (opened) this.options.onCue('booster');
  }

  /** The player tapped a sealed stack: its seal wiggles. */
  nudgeSeal(stack: number): void {
    this.nudgedStack = stack;
    this.nudgeStart = performance.now();
    this.invalidate();
  }

  private segmentCells(segments: readonly number[]): number[] {
    return segments.flatMap((segment) => this.state.level.segments[segment]?.cells ?? []);
  }

  private basketSprites(tiles: readonly TileRef[]): TileSprite[] {
    return tiles.flatMap((tile) => {
      const sprite = this.sprites.get(tile.id);
      return sprite ? [sprite] : [];
    });
  }

  private newSprite(tile: TileRef, at: Point, size: number): TileSprite {
    const sprite: TileSprite = {
      id: tile.id,
      color: tile.color,
      gold: tile.gold === true,
      x: at.x,
      y: at.y,
      size,
      target: at,
      motion: null,
      landedAt: -Infinity,
      rotation: 0,
      grouped: false,
    };
    this.sprites.set(tile.id, sprite);
    return sprite;
  }

  private requireLayout(): GameLayout {
    if (!this.layout) throw new Error('GameView used before resize');
    return this.layout;
  }

  private boardSprite(tile: TileRef, stack: number, previous: GameState): TileSprite {
    const layout = this.requireLayout();
    const tiles = previous.stacks[stack] ?? [];
    const depth = tiles.length - 1 - tiles.findIndex((t) => t.id === tile.id);
    const top = this.stackTop(layout, stack);
    const at = { x: top.x, y: top.y + Math.min(depth, VISIBLE_LOWER_LAYERS) * layout.peek };
    return this.newSprite(tile, at, layout.tile);
  }

  private onTilePicked(
    tile: TileRef,
    fromStack: number,
    basketIndex: number,
    previous: GameState,
  ): void {
    const layout = this.requireLayout();
    const start = this.stackTop(layout, fromStack);
    const sprite = this.newSprite(tile, start, layout.tile);
    // The core inserts next to its colour; mirror that against the sprites still on show.
    const before = previous.basket[basketIndex];
    const anchor = before ? this.basketOrder.findIndex((s) => s.id === before.tile.id) : -1;
    if (anchor >= 0) this.basketOrder.splice(anchor, 0, sprite);
    else this.basketOrder.push(sprite);
    sprite.target = this.slotPoint(layout, this.basketOrder.indexOf(sprite));
    sprite.motion = {
      from: start,
      fromSize: layout.tile,
      toSize: this.basketTileSize(layout),
      lift: FLIGHT_LIFT,
      start: this.now,
      duration: FLIGHT_MS,
      arc: true,
    };
    this.options.onCue('tap');
  }

  private onTileReturned(tile: TileRef, toStack: number): void {
    const layout = this.requireLayout();
    const sprite = this.sprites.get(tile.id);
    if (!sprite) return;
    this.basketOrder = this.basketOrder.filter((s) => s !== sprite);
    this.hiddenBoardTiles.add(tile.id);
    sprite.target = this.stackTop(layout, toStack);
    sprite.motion = {
      from: { x: sprite.x, y: sprite.y },
      fromSize: sprite.size,
      toSize: layout.tile,
      lift: FLIGHT_LIFT,
      start: this.now,
      duration: RETURN_MS,
      arc: true,
      onLand: () => {
        this.sprites.delete(tile.id);
        this.hiddenBoardTiles.delete(tile.id);
      },
    };
    this.options.onCue('booster');
  }

  private startGroup(sprites: TileSprite[], color: number, cells: readonly number[]): void {
    for (const sprite of sprites) sprite.grouped = true;
    this.groups.push({
      sprites,
      color,
      cells,
      phase: 'gather',
      phaseStart: this.now,
      origins: [],
      mergePoint: { x: 0, y: 0 },
      originSize: 0,
    });
  }

  private retargetBasket(snap: boolean): void {
    const layout = this.layout;
    if (!layout) return;
    const size = this.basketTileSize(layout);
    this.basketOrder.forEach((sprite, index) => {
      const target = this.slotPoint(layout, index);
      if (snap && !sprite.motion) {
        sprite.x = target.x;
        sprite.y = target.y;
        sprite.size = size;
      }
      if (sprite.target.x === target.x && sprite.target.y === target.y) return;
      sprite.target = target;
      // An arriving tile already steers toward its (moving) target.
      if (sprite.motion?.arc) return;
      sprite.motion = {
        from: { x: sprite.x, y: sprite.y },
        fromSize: sprite.size,
        toSize: size,
        lift: 0,
        start: this.now,
        duration: SLIDE_MS,
        arc: false,
      };
    });
  }

  // ---- frame loop --------------------------------------------------------------

  invalidate(): void {
    if (this.destroyed || this.frame !== 0) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Resolves once every flight, merge, paint pop and the win finale have played out. */
  whenSettled(): Promise<void> {
    if (!this.busy()) return Promise.resolve();
    return new Promise((resolve) => this.settleWaiters.push(resolve));
  }

  get settled(): boolean {
    return !this.busy();
  }

  private busy(): boolean {
    if (this.destroyed) return false;
    if (this.groups.length > 0 || this.now < this.shuffleStart + SHUFFLE_MS) return true;
    for (const sprite of this.sprites.values()) if (sprite.motion) return true;
    for (const start of this.paintStart.values()) if (this.now < start + PAINT_POP_MS) return true;
    if (this.failCuePending || this.now < this.shakeStart + SHAKE_MS) return true;
    if (this.state.status !== 'won') return false;
    return this.finaleStart === null || this.now < this.finaleStart + FINALE_MS;
  }

  private animatesContinuously(): boolean {
    if (this.state.status !== 'playing') return false;
    if (this.hintStack >= 0 || this.state.mode === 'orderedReveal' || this.inDanger()) return true;
    if (this.now < this.nudgeStart + 500) return true;
    // Gold glints and an urgent countdown pulses, but only on the tiles the player can see.
    return this.state.stacks.some((stack) =>
      stack
        .slice(-1 - VISIBLE_LOWER_LAYERS)
        .some((tile) => tile.gold || crackLeft(this.state, tile) <= 3),
    );
  }

  private flushSettled(): void {
    const waiters = this.settleWaiters;
    this.settleWaiters = [];
    waiters.forEach((resolve) => resolve());
  }

  private readonly tick = (time: number): void => {
    this.frame = 0;
    if (this.destroyed) return;
    const dt = this.lastFrame ? Math.min(MAX_FRAME_SECONDS, (time - this.lastFrame) / 1000) : 0;
    this.lastFrame = time;
    this.now = Math.max(this.now, time);
    for (const sprite of this.sprites.values()) if (!sprite.grouped) this.advance(sprite);
    this.updateGroups();
    this.updateFinale();
    this.updateFail();
    this.particles.step(dt);
    this.trauma = Math.max(0, this.trauma - dt * TRAUMA_DECAY);
    this.popups = this.popups.filter((popup) => this.now < popup.start + POPUP_MS);
    this.draw();

    const busy = this.busy();
    if (!busy) this.flushSettled();
    const lively =
      this.trauma > 0 ||
      this.popups.length > 0 ||
      (this.heldAt === null && this.comboElapsed() < COMBO_WINDOW_MS + HOURGLASS_FLIP_MS + 100);
    if (busy || lively || this.particles.active || this.animatesContinuously()) {
      this.frame = requestAnimationFrame(this.tick);
    } else {
      this.lastFrame = 0;
    }
  };

  private advance(sprite: TileSprite): void {
    const motion = sprite.motion;
    if (!motion) return;
    const raw = clamp01((this.now - motion.start) / motion.duration);
    if (motion.arc) {
      const control = {
        x: (motion.from.x + sprite.target.x) / 2,
        y: Math.min(motion.from.y, sprite.target.y) - motion.lift,
      };
      const point = quadraticPoint(motion.from, control, sprite.target, ease.inOutCubic(raw));
      sprite.x = point.x;
      sprite.y = point.y;
      sprite.rotation = Math.sin(raw * Math.PI) * 0.16 * (motion.from.x < sprite.target.x ? 1 : -1);
    } else {
      const t = ease.outCubic(raw);
      sprite.x = motion.from.x + (sprite.target.x - motion.from.x) * t;
      sprite.y = motion.from.y + (sprite.target.y - motion.from.y) * t;
    }
    sprite.size = motion.fromSize + (motion.toSize - motion.fromSize) * ease.outQuad(raw);
    if (raw < 1) return;
    sprite.motion = null;
    sprite.rotation = 0;
    sprite.x = sprite.target.x;
    sprite.y = sprite.target.y;
    sprite.size = motion.toSize;
    if (motion.arc) {
      sprite.landedAt = this.now;
      this.options.onCue('land');
    }
    motion.onLand?.();
  }

  private updateGroups(): void {
    const layout = this.layout;
    if (!layout) return;
    for (const group of this.groups) {
      if (group.phase === 'gather') this.gather(group, layout);
      else if (group.phase === 'merge') this.merge(group);
      else this.fly(group, layout);
    }
    this.groups = this.groups.filter((group) => group.sprites.length > 0);
    this.playPaintCue();
  }

  private gather(group: ResolveGroup, layout: GameLayout): void {
    // Tiles still landing finish their own flight before the triple lifts off.
    if (group.sprites.some((s) => s.motion)) {
      for (const sprite of group.sprites) this.advance(sprite);
      return;
    }
    this.basketOrder = this.basketOrder.filter((s) => !group.sprites.includes(s));
    this.retargetBasket(false);
    group.origins = group.sprites.map((s) => ({ x: s.x, y: s.y }));
    const count = Math.max(1, group.origins.length);
    const cx = group.origins.reduce((sum, p) => sum + p.x, 0) / count;
    const cy = group.origins.reduce((sum, p) => sum + p.y, 0) / count;
    group.mergePoint = { x: cx, y: cy - layout.slot * 0.4 };
    group.originSize = this.basketTileSize(layout);
    group.phase = 'merge';
    group.phaseStart = this.now;
    const shades = tileShades(this.colorName(group.color));
    this.particles.burst(
      group.mergePoint.x,
      group.mergePoint.y,
      [shades.base, shades.light, PALETTE.white],
      22,
      240,
      layout.slot * 0.2,
    );
    this.combo = this.comboElapsed() <= COMBO_WINDOW_MS ? this.combo + 1 : 1;
    this.lastTripleAt = this.now;
    this.best = Math.max(this.best, this.combo);
    const points = triplePoints(this.combo);
    this.tripleTotal += points;
    this.options.onScore?.(this.tripleTotal);
    this.popups = this.popups.filter((popup) => popup.kind !== 'points');
    this.popups.push({
      kind: 'points',
      text: `+${points}`,
      x: group.mergePoint.x + layout.slot * 0.9,
      y: group.mergePoint.y + layout.slot * 0.1,
      start: this.now,
      color: shades.base,
    });
    if (this.combo >= 2) {
      // One combo label at a time: the new count replaces the old one where it stands.
      this.popups = this.popups.filter((popup) => popup.kind !== 'combo');
      this.popups.push({
        kind: 'combo',
        text: this.options.comboLabel(this.combo),
        level: this.combo,
        x: group.mergePoint.x,
        y: group.mergePoint.y - layout.slot * 0.5,
        start: this.now,
        color: shades.base,
      });
      // Sparks fly off the combo medallion as its count goes up.
      const { x: hx, y: hy, w: hw } = layout.hourglass;
      const tier = comboColor(this.combo);
      this.particles.burst(
        hx + hw,
        hy,
        [tier, mix(tier, PALETTE.white, 0.5), PALETTE.saffron],
        6 + Math.min(5, this.combo) * 2,
        170,
        layout.slot * 0.08,
      );
      this.kick(TRAUMA.triple + TRAUMA.comboStep * Math.min(5, this.combo));
      this.options.onCue('combo', this.combo);
    } else {
      this.kick(TRAUMA.triple);
      this.options.onCue('triple');
    }
  }

  private merge(group: ResolveGroup): void {
    const raw = clamp01((this.now - group.phaseStart) / MERGE_MS);
    const t = ease.outBack(raw);
    group.sprites.forEach((sprite, i) => {
      const origin = group.origins[i] ?? group.mergePoint;
      sprite.x = origin.x + (group.mergePoint.x - origin.x) * t;
      sprite.y = origin.y + (group.mergePoint.y - origin.y) * t;
      sprite.size = group.originSize * (1 + 0.15 * ease.outQuad(raw));
      sprite.rotation = 0;
    });
    if (raw < 1) return;
    group.phase = 'fly';
    group.phaseStart = this.now;
  }

  private fly(group: ResolveGroup, layout: GameLayout): void {
    const raw = clamp01((this.now - group.phaseStart) / FLY_TO_MOSAIC_MS);
    const t = ease.inOutCubic(raw);
    const target = this.cellsCentroid(layout, group.cells);
    const sideways = group.mergePoint.x < target.x ? -1 : 1;
    const control = {
      x: (group.mergePoint.x + target.x) / 2 + sideways * layout.slot,
      y: Math.min(group.mergePoint.y, target.y) - layout.slot * 0.6,
    };
    const point = quadraticPoint(group.mergePoint, control, target, t);
    const cell = cellGeometry(this.source, layout.mosaic).cell;
    const startSize = group.originSize * 1.15;
    const endSize = Math.max(cell * 1.4, startSize * 0.45);
    const spread = (1 - t) * layout.slot * 0.24;
    group.sprites.forEach((sprite, i) => {
      sprite.x = point.x + spread * (i - (group.sprites.length - 1) / 2);
      sprite.y = point.y;
      sprite.size = startSize + (endSize - startSize) * t;
      sprite.rotation = raw * Math.PI * 0.5 * sideways;
    });
    const shades = tileShades(this.colorName(group.color));
    if (raw < 1) {
      if (Math.random() < 0.6)
        this.particles.sparkle(point.x, point.y, shades.light, layout.slot * 0.5);
      return;
    }
    group.cells.forEach((cellIndex, i) =>
      this.paintStart.set(cellIndex, this.now + i * PAINT_STAGGER_MS),
    );
    for (const sprite of group.sprites) this.sprites.delete(sprite.id);
    group.sprites.length = 0;
    this.particles.burst(
      target.x,
      target.y,
      [shades.base, shades.light, PALETTE.white],
      16,
      180,
      cell * 0.6,
    );
  }

  private playPaintCue(): void {
    for (const start of this.paintStart.values()) {
      if (start > this.lastPaintCue && start <= this.now) {
        this.options.onCue('paint');
        break;
      }
    }
    this.lastPaintCue = this.now;
  }

  private updateFinale(): void {
    const layout = this.layout;
    if (!layout || this.state.status !== 'won' || this.finaleStart !== null) return;
    if (this.groups.length > 0) return;
    for (const start of this.paintStart.values()) if (this.now < start + PAINT_POP_MS) return;
    this.finaleStart = this.now;
    this.kick(TRAUMA.win);
    this.options.onCue('win');
    const { x, y, size } = layout.mosaic;
    const colors = [...this.palette.map((c) => tileShades(c).base), PALETTE.white];
    const bursts = 5;
    for (let i = 0; i < bursts; i++) {
      this.particles.burst(x + size * ((i + 0.5) / bursts), y + size * 0.25, colors, 14, 280, 8);
    }
  }

  private updateFail(): void {
    if (!this.failCuePending || this.now < this.shakeStart) return;
    this.failCuePending = false;
    this.kick(TRAUMA.fail);
    this.options.onCue('fail');
  }

  private inDanger(): boolean {
    return this.state.status === 'playing' && this.state.capacity - this.state.basket.length <= 1;
  }

  private colorName(color: number): TileColor {
    return this.palette[color] ?? 'cobalt';
  }

  // ---- drawing -----------------------------------------------------------------

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // The board is not mirrored for right-to-left languages, and "+2" stays "+2".
    ctx.direction = 'ltr';
    ctx.clearRect(0, 0, this.width, this.height);
    const layout = this.layout;
    if (!layout) return;
    ctx.save();
    this.applyShake();
    this.drawMosaic(layout);
    this.drawNextStrip(layout);
    this.drawBoard(layout);
    this.drawBasket(layout);
    this.drawSprites(layout);
    this.particles.draw(ctx);
    this.drawPopups(layout);
    ctx.restore();
    this.drawDangerGlow();
  }

  /** Camera shake from accumulated trauma: smooth, decaying, never a jitter of noise. */
  private applyShake(): void {
    if (this.trauma <= 0) return;
    const power = this.trauma * this.trauma;
    const t = this.now / 1000;
    const wave = (a: number, b: number, c: number): number =>
      (Math.sin(t * a) + Math.sin(t * b + 1.7) * 0.6 + Math.sin(t * c + 4.1) * 0.3) / 1.9;
    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 2;
    ctx.translate(
      cx + wave(53, 87, 131) * SHAKE_MAX_PX * power,
      cy + wave(61, 97, 149) * SHAKE_MAX_PX * power,
    );
    ctx.rotate(wave(41, 71, 113) * SHAKE_MAX_RAD * power);
    ctx.translate(-cx, -cy);
  }

  private drawPopups(layout: GameLayout): void {
    const ctx = this.ctx;
    for (const popup of this.popups) {
      const raw = clamp01((this.now - popup.start) / POPUP_MS);
      const scale = raw < 0.25 ? ease.outBack(raw / 0.25) : 1;
      const alpha = raw > 0.7 ? 1 - (raw - 0.7) / 0.3 : 1;
      const y = popup.y - ease.outCubic(raw) * layout.slot * 0.9;
      const size = Math.round(layout.slot * (popup.kind === 'combo' ? 0.5 : 0.34));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(popup.x, y);
      ctx.scale(scale, scale);
      ctx.font = `700 ${size}px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      if (popup.kind === 'combo') this.drawRibbon(ctx.measureText(popup.text).width, size, popup);
      ctx.lineWidth = Math.max(3, size * (popup.kind === 'combo' ? 0.16 : 0.22));
      ctx.strokeStyle = PALETTE.navy;
      ctx.strokeText(popup.text, 0, 0);
      ctx.fillStyle = popup.kind === 'combo' ? PALETTE.creamLight : PALETTE.creamLight;
      ctx.fillText(popup.text, 0, 0);
      ctx.restore();
    }
  }

  /** A glazed ribbon behind a combo's words, with folded ends, in its tier's colour. */
  private drawRibbon(textWidth: number, size: number, popup: Popup): void {
    const ctx = this.ctx;
    const color = comboColor(popup.level ?? 2);
    const w = textWidth + size * 1.3;
    const h = size * 1.3;
    const tail = size * 0.6;
    // Folded tails tucked behind the band.
    ctx.fillStyle = mix(color, PALETTE.navy, 0.4);
    for (const side of [-1, 1] as const) {
      const ex = side * (w / 2 + tail * 0.9);
      ctx.beginPath();
      ctx.moveTo(side * (w / 2 - tail * 0.3), -h * 0.28);
      ctx.lineTo(ex, -h * 0.28);
      ctx.lineTo(ex - side * tail * 0.45, h * 0.2);
      ctx.lineTo(ex, h * 0.68);
      ctx.lineTo(side * (w / 2 - tail * 0.3), h * 0.68);
      ctx.closePath();
      ctx.fill();
    }
    const band = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    band.addColorStop(0, mix(color, PALETTE.white, 0.28));
    band.addColorStop(1, color);
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.quadraticCurveTo(0, -h / 2 - size * 0.18, w / 2, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.quadraticCurveTo(0, h / 2 - size * 0.18, -w / 2, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = Math.max(1.5, size * 0.07);
    ctx.stroke();
    // A gold thread along the band.
    ctx.strokeStyle = withAlpha(PALETTE.saffron, 0.9);
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    ctx.moveTo(-w / 2 + size * 0.2, -h / 2 + size * 0.16);
    ctx.quadraticCurveTo(0, -h / 2 - size * 0.02, w / 2 - size * 0.2, -h / 2 + size * 0.16);
    ctx.stroke();
  }

  /** A warm red breath at the screen edges while only one basket slot is left. */
  private drawDangerGlow(): void {
    if (!this.inDanger()) return;
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(this.now / 220);
    const r = Math.hypot(this.width, this.height) / 2;
    const glow = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      r * 0.55,
      this.width / 2,
      this.height / 2,
      r,
    );
    glow.addColorStop(0, withAlpha(PALETTE.coral, 0));
    glow.addColorStop(1, withAlpha(PALETTE.coral, 0.16 + 0.12 * pulse));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawMosaic(layout: GameLayout): void {
    const highlight = new Set(this.segmentCells(openSegments(this.state)));
    const finale =
      this.finaleStart === null ? undefined : clamp01((this.now - this.finaleStart) / FINALE_MS);
    this.mosaicLayer.draw(
      this.ctx,
      this.source,
      layout.mosaic,
      {
        paint: (cell) => {
          const start = this.paintStart.get(cell);
          return start === undefined ? 0 : clamp01((this.now - start) / PAINT_POP_MS);
        },
        colorblind: this.tiles.colorblind,
        showNumbers: true,
        highlight,
        highlightPulse: 0.5 + 0.5 * Math.sin(this.now / 260),
        ...(finale !== undefined && finale < 1 ? { shimmer: ease.inOutCubic(finale) } : {}),
      },
      this.dpr,
    );
  }

  private drawNextStrip(layout: GameLayout): void {
    const strip = layout.next;
    if (!strip) return;
    const ctx = this.ctx;
    const colors = openSegments(this.state).map((s) => this.state.level.segments[s]?.color ?? -1);
    const chip = strip.h * 0.78;
    const chipGap = 8;
    ctx.font = `600 ${Math.round(strip.h * 0.5)}px ${FONT_FAMILY}`;
    const label = this.options.nextLabel;
    const labelWidth = ctx.measureText(label).width;
    const total = labelWidth + chipGap * 1.5 + colors.length * (chip + chipGap) - chipGap;
    let x = strip.x + (strip.w - total) / 2;
    const cy = strip.y + strip.h / 2;
    ctx.fillStyle = PALETTE.navy;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, cy + 1);
    x += labelWidth + chipGap * 1.5;
    for (const color of colors) {
      const name = this.palette[color];
      if (name) this.tiles.draw(ctx, name, x + chip / 2, cy, chip);
      x += chip + chipGap;
    }
  }

  private drawBoard(layout: GameLayout): void {
    const ctx = this.ctx;
    const { board, tile, peek } = layout;
    // A glazed tray under the stacks, so the tiles read clearly against any sky.
    ctx.fillStyle = withAlpha(PALETTE.creamLight, 0.62);
    roundRectPath(ctx, board.x, board.y, board.w, board.h, 18);
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.sandDark, 0.6);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    const shuffle = clamp01((this.now - this.shuffleStart) / SHUFFLE_MS);
    const stacks = shuffle < 0.5 && this.oldStacks ? this.oldStacks : this.state.stacks;
    const hintPulse = 0.5 + 0.5 * Math.sin(this.now / 180);

    this.state.level.definition.board.stacks.forEach((definition, index) => {
      const center = layout.stackCenter(definition.column, definition.row);
      const visible = (stacks[index] ?? []).filter((t) => !this.hiddenBoardTiles.has(t.id));
      if (visible.length === 0) {
        this.drawEmptySocket(center, tile);
        return;
      }
      const scale = shuffleScale(shuffle, index * SHUFFLE_STAGGER);
      const transform = { scaleX: scale, scaleY: scale };
      const lower = Math.min(visible.length - 1, VISIBLE_LOWER_LAYERS);
      for (let depth = lower; depth >= 1; depth--) {
        const below = visible[visible.length - 1 - depth];
        const name = below ? this.palette[below.color] : undefined;
        if (!below || !name) continue;
        const faceDown = this.veiled || below.mystery === true;
        const y = center.y + depth * peek;
        this.tiles.draw(ctx, name, center.x, y, tile, faceDown ? 'veiled' : 'faded', transform);
        if (scale > 0.5) this.drawMarks(below, center.x, y, tile, false, faceDown, -1);
      }
      const top = visible[visible.length - 1];
      const topName = top ? this.palette[top.color] : undefined;
      if (topName) {
        const pressed = index === this.pressedStack;
        const press = pressed ? PRESSED_SCALE : 1;
        const y = center.y + (pressed ? tile * 0.04 : 0);
        this.tiles.draw(ctx, topName, center.x, y, tile, 'top', {
          scaleX: scale * press,
          scaleY: scale * press,
        });
        if (top && scale > 0.5) this.drawMarks(top, center.x, y, tile * press, true, false, index);
      }

      // A cracked tile still under others shows its count on the stack's top tile, with a
      // small chevron pointing down, so the deadline can be planned before it comes up.
      if (scale > 0.5 && top && top.crack === undefined) {
        let soonest = Infinity;
        for (let depth = 1; depth <= lower; depth++) {
          const below = visible[visible.length - 1 - depth];
          if (below) soonest = Math.min(soonest, crackLeft(this.state, below));
        }
        if (soonest !== Infinity) {
          const [x, y, r] = countdownSpot(center.x, center.y, tile);
          drawBuriedMarker(ctx, x, y + r * 0.95, r * 0.5);
          drawCountdown(ctx, x, y, r * 0.88, soonest, this.now);
        }
      }
      const hidden = visible.length - 1 - lower;
      if (hidden > 0 && scale > 0.5) {
        this.drawBadge(
          layout,
          center.x + tile * 0.44,
          center.y + lower * peek + tile * 0.42,
          `+${hidden}`,
        );
      }
      if (index === this.hintStack) {
        ctx.strokeStyle = withAlpha(PALETTE.saffron, 0.45 + 0.55 * hintPulse);
        ctx.lineWidth = 3;
        const ring = tile * 1.24;
        roundRectPath(ctx, center.x - ring / 2, center.y - ring / 2, ring, ring, tile * 0.26);
        ctx.stroke();
      }
    });
  }

  /** Gold rim, wax seal, cracks with their countdown, or the mystery question mark. */
  private drawMarks(
    tile: TileRef,
    x: number,
    y: number,
    size: number,
    top: boolean,
    faceDown: boolean,
    stack: number,
  ): void {
    const ctx = this.ctx;
    if (tile.mystery && faceDown) drawMystery(ctx, x, y, size);
    if (tile.gold && !faceDown) drawGoldRim(ctx, x, y, size, this.now, !top);
    if (tile.crack !== undefined) {
      const left = crackLeft(this.state, tile);
      const severity = clamp01(1 - (left - 1) / 6);
      drawCracks(ctx, x, y, size, tile.id, severity);
      if (top) drawCountdown(ctx, ...countdownSpot(x, y, size), left, this.now);
    }
    const sealed = sealLeft(this.state, tile);
    if (sealed > 0) {
      const wobble = stack === this.nudgedStack ? clamp01((this.now - this.nudgeStart) / 500) : 1;
      drawSeal(ctx, x, y, size, sealed, !top, wobble < 1 ? wobble : 0);
    }
  }

  private drawEmptySocket(center: Point, tile: number): void {
    const ctx = this.ctx;
    const size = tile * 0.8;
    ctx.fillStyle = withAlpha(PALETTE.sandDark, 0.16);
    roundRectPath(ctx, center.x - size / 2, center.y - size / 2, size, size, tile * 0.18);
    ctx.fill();
  }

  private drawBadge(layout: GameLayout, x: number, y: number, text: string): void {
    const ctx = this.ctx;
    const r = Math.max(9, layout.tile * 0.2);
    ctx.fillStyle = PALETTE.navy;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.creamLight;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.creamLight;
    ctx.font = `700 ${Math.round(r * 1.05)}px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  }

  private drawBasket(layout: GameLayout): void {
    const ctx = this.ctx;
    const { basket, slot, slotCenters } = layout;
    const shakeT = (this.now - this.shakeStart) / SHAKE_MS;
    const offset =
      shakeT >= 0 && shakeT < 1 ? Math.sin(shakeT * Math.PI * 7) * (1 - shakeT) * 9 : 0;
    const lost = this.state.status === 'lost' && shakeT >= 0;
    ctx.save();
    ctx.translate(offset, 0);
    ctx.fillStyle = withAlpha(PALETTE.navyDeep, 0.18);
    roundRectPath(ctx, basket.x + 1, basket.y + 4, basket.w, basket.h, 18);
    ctx.fill();
    ctx.fillStyle = PALETTE.creamDeep;
    roundRectPath(ctx, basket.x, basket.y, basket.w, basket.h, 18);
    ctx.fill();
    const pulse = 0.5 + 0.5 * Math.sin(this.now / 150);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle =
      this.inDanger() || lost ? withAlpha(PALETTE.coral, 0.55 + 0.45 * pulse) : PALETTE.navy;
    ctx.stroke();

    const pop = clamp01((this.now - this.capacityPopStart) / CAPACITY_POP_MS);
    slotCenters.forEach((center, index) => {
      const fresh = index === slotCenters.length - 1 && pop < 1;
      const size = slot * 0.94 * (fresh ? ease.outBack(pop) : 1);
      const left = center.x - size / 2;
      const top = center.y - size / 2;
      ctx.fillStyle = PALETTE.grout;
      roundRectPath(ctx, left, top, size, size, size * 0.22);
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.navyDeep, 0.16);
      ctx.lineWidth = 2;
      roundRectPath(ctx, left + 1, top + 1, size - 2, size - 2, size * 0.2);
      ctx.stroke();
    });
    this.drawHourglass(layout);
    ctx.restore();
  }

  /** Time since the last triple on the combo clock, which stops while the game is held. */
  private comboElapsed(): number {
    return (this.heldAt ?? this.now) - this.lastTripleAt;
  }

  /**
   * Stops the combo clock (the pause panel, a booster offer, the app in the background).
   * Several reasons can hold it at once; it runs again when the last one lets go.
   */
  hold(reason: string): void {
    if (this.holds.size === 0) this.heldAt = Math.max(this.now, performance.now());
    this.holds.add(reason);
  }

  release(reason: string): void {
    if (!this.holds.delete(reason) || this.holds.size > 0 || this.heldAt === null) return;
    const resumedAt = Math.max(this.now, performance.now());
    // The time spent paused does not count: the triple moves forward by as much.
    if (Number.isFinite(this.lastTripleAt)) this.lastTripleAt += resumedAt - this.heldAt;
    this.now = resumedAt;
    this.heldAt = null;
    this.invalidate();
  }

  /**
   * The combo window as an hourglass: sand runs while the next triple still counts as a
   * combo, and the glass turns over the moment the time is up.
   */
  private hourglassState(): { top: number; angle: number; flowing: boolean; pulse: number } {
    const elapsed = this.comboElapsed();
    if (elapsed < COMBO_WINDOW_MS) {
      const refill = clamp01(elapsed / HOURGLASS_REFILL_MS);
      return {
        top: 1 - elapsed / COMBO_WINDOW_MS,
        angle: 0,
        flowing: true,
        pulse: 1 + 0.14 * (1 - ease.outCubic(refill)),
      };
    }
    if (elapsed < COMBO_WINDOW_MS + HOURGLASS_FLIP_MS) {
      const t = (elapsed - COMBO_WINDOW_MS) / HOURGLASS_FLIP_MS;
      return { top: 0, angle: Math.PI * ease.inOutCubic(t), flowing: false, pulse: 1 };
    }
    return { top: 1, angle: 0, flowing: false, pulse: 1 };
  }

  private drawHourglass(layout: GameLayout): void {
    const ctx = this.ctx;
    const { x, y, w, h } = layout.hourglass;
    const { top, angle, flowing, pulse } = this.hourglassState();
    const cx = x + w / 2;
    const cy = y + h / 2;
    const running = flowing && this.combo >= 2;
    // The last stretch of the window: the sand reddens, the glass glows and trembles.
    const urgency = flowing ? clamp01((0.32 - top) / 0.32) : 0;
    const tier = comboColor(this.combo);

    if (running) {
      const throb = urgency > 0 ? 0.5 + 0.5 * Math.sin(this.now / 110) : 0;
      const glowColor = urgency > 0 ? PALETTE.coral : tier;
      const glow = ctx.createRadialGradient(cx, cy, h * 0.1, cx, cy, h * 0.78);
      glow.addColorStop(0, withAlpha(glowColor, 0.34 + 0.22 * urgency * throb));
      glow.addColorStop(1, withAlpha(glowColor, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(cx - h, cy - h, h * 2, h * 2);
    }

    const cap = Math.max(4, h * 0.12);
    const bulb = h / 2 - cap;
    const half = w * 0.34;
    const neck = Math.max(1.4, w * 0.055);
    const wobble = urgency > 0 ? Math.sin(this.now / 38) * 0.06 * urgency : 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + wobble);
    ctx.scale(pulse, pulse);
    ctx.globalAlpha = flowing || angle > 0 ? 1 : 0.72;

    const glass = (sign: 1 | -1): void => {
      ctx.beginPath();
      ctx.moveTo(-half, sign * bulb);
      ctx.bezierCurveTo(-half * 1.02, sign * bulb * 0.42, -neck, sign * bulb * 0.22, -neck, 0);
      ctx.lineTo(neck, 0);
      ctx.bezierCurveTo(
        neck,
        sign * bulb * 0.22,
        half * 1.02,
        sign * bulb * 0.42,
        half,
        sign * bulb,
      );
      ctx.closePath();
    };

    // Glass, faintly tinted and lighter at its edges.
    const pane = ctx.createLinearGradient(-half, 0, half, 0);
    pane.addColorStop(0, withAlpha(PALETTE.white, 0.62));
    pane.addColorStop(0.45, withAlpha(mix(PALETTE.turquoise, PALETTE.white, 0.75), 0.4));
    pane.addColorStop(1, withAlpha(PALETTE.white, 0.55));
    for (const sign of [-1, 1] as const) {
      glass(sign);
      ctx.fillStyle = pane;
      ctx.fill();
    }

    // Sand: saffron, warming to coral as the time runs out.
    const grain = mix(PALETTE.saffron, PALETTE.coral, urgency * 0.75);
    const sandFill = (from: number, to: number): CanvasGradient => {
      const g = ctx.createLinearGradient(0, from, 0, to);
      g.addColorStop(0, mix(grain, PALETTE.white, 0.22));
      g.addColorStop(1, mix(grain, PALETTE.navy, 0.18));
      return g;
    };
    const fallen = 1 - top;
    const moundHeight = bulb * Math.sqrt(fallen) * 0.86;
    const moundPeak = bulb - moundHeight * 1.12;
    if (top > 0.01) {
      ctx.save();
      glass(-1);
      ctx.clip();
      const surface = -bulb * Math.sqrt(top) * 0.9;
      // While it runs, the surface dips into a funnel over the neck.
      const dip = flowing ? Math.min(-surface * 0.55, bulb * 0.2) : 0;
      ctx.beginPath();
      ctx.moveTo(-half * 1.1, surface);
      ctx.quadraticCurveTo(-half * 0.25, surface, 0, surface + dip);
      ctx.quadraticCurveTo(half * 0.25, surface, half * 1.1, surface);
      ctx.lineTo(half * 1.1, 1);
      ctx.lineTo(-half * 1.1, 1);
      ctx.closePath();
      ctx.fillStyle = sandFill(surface, 0);
      ctx.fill();
      ctx.restore();
    }
    if (fallen > 0.01) {
      ctx.save();
      glass(1);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(-half * 1.1, bulb);
      ctx.lineTo(-half * 1.1, bulb - moundHeight * 0.4);
      ctx.quadraticCurveTo(-half * 0.3, moundPeak + moundHeight * 0.12, 0, moundPeak);
      ctx.quadraticCurveTo(
        half * 0.3,
        moundPeak + moundHeight * 0.12,
        half * 1.1,
        bulb - moundHeight * 0.4,
      );
      ctx.lineTo(half * 1.1, bulb);
      ctx.closePath();
      ctx.fillStyle = sandFill(moundPeak, bulb);
      ctx.fill();
      // Light on the mound's left slope.
      ctx.strokeStyle = withAlpha(PALETTE.white, 0.45);
      ctx.lineWidth = Math.max(0.8, w * 0.03);
      ctx.beginPath();
      ctx.moveTo(-half * 0.7, bulb - moundHeight * 0.45);
      ctx.quadraticCurveTo(-half * 0.25, moundPeak + moundHeight * 0.18, -neck, moundPeak + 1);
      ctx.stroke();
      ctx.restore();
    }
    // The falling stream, with grains running down it.
    if (flowing && top > 0.01) {
      const bottom = fallen > 0.01 ? moundPeak : bulb;
      ctx.strokeStyle = grain;
      ctx.lineWidth = Math.max(1, neck * 0.8);
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.lineTo(0, bottom);
      ctx.stroke();
      ctx.fillStyle = mix(grain, PALETTE.white, 0.35);
      for (let k = 0; k < 4; k++) {
        const t = (this.now / 300 + k / 4) % 1;
        ctx.beginPath();
        ctx.arc(
          (k % 2 ? 0.6 : -0.6) * neck * t,
          bottom * t,
          Math.max(0.7, neck * 0.55),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    for (const sign of [-1, 1] as const) {
      glass(sign);
      ctx.strokeStyle = withAlpha(PALETTE.navy, 0.5);
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    // Glints on both bulbs.
    ctx.strokeStyle = withAlpha(PALETTE.white, 0.92);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, w * 0.045);
    for (const sign of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(-half * 0.66, sign * bulb * 0.86);
      ctx.quadraticCurveTo(-half * 0.72, sign * bulb * 0.52, -half * 0.36, sign * bulb * 0.3);
      ctx.stroke();
    }

    // The frame: turned walnut posts with beads, and caps trimmed in brass.
    const wood = mix(PALETTE.sandDark, PALETTE.navy, 0.42);
    const woodLight = mix(PALETTE.saffron, PALETTE.sandDark, 0.45);
    const post = Math.max(2, w * 0.1);
    for (const side of [-1, 1] as const) {
      const px = side * (w / 2 - post * 0.75);
      const grad = ctx.createLinearGradient(px - post / 2, 0, px + post / 2, 0);
      grad.addColorStop(0, woodLight);
      grad.addColorStop(1, wood);
      ctx.fillStyle = grad;
      ctx.fillRect(px - post / 2, -bulb, post, bulb * 2);
      for (const at of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.ellipse(px, at * bulb, post * 0.85, post * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const sign of [-1, 1] as const) {
      const capY = sign === -1 ? -h / 2 : h / 2 - cap;
      const capGrad = ctx.createLinearGradient(0, capY, 0, capY + cap);
      capGrad.addColorStop(0, woodLight);
      capGrad.addColorStop(1, wood);
      ctx.fillStyle = capGrad;
      roundRectPath(ctx, -w / 2, capY, w, cap, cap * 0.45);
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.navyDeep, 0.5);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = PALETTE.saffron;
      ctx.fillRect(-w / 2 + 2, capY + cap * 0.42, w - 4, Math.max(1, cap * 0.18));
    }
    ctx.restore();

    this.drawComboMedallion(layout);
  }

  /**
   * The running combo as a glazed star tile pinned to the hourglass: "×3" in the colour
   * of its tier, popping when it grows, with turning rays from ×4 on.
   */
  private drawComboMedallion(layout: GameLayout): void {
    if (this.combo < 2) return;
    const elapsed = this.comboElapsed();
    const fade =
      elapsed <= COMBO_WINDOW_MS ? 1 : 1 - clamp01((elapsed - COMBO_WINDOW_MS) / HOURGLASS_FLIP_MS);
    if (fade <= 0) return;
    const ctx = this.ctx;
    const { x, y, w } = layout.hourglass;
    const r = Math.max(13, layout.slot * 0.36);
    // Pinned over the glass's top corner, rising a little out of the basket.
    const bx = x + w - r * 0.05;
    const by = y + r * 0.05;
    const popT = clamp01(elapsed / 420);
    const scale = popT < 1 ? 0.55 + 0.45 * ease.outBack(popT) : 1;
    const color = comboColor(this.combo);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(bx, by);
    ctx.scale(scale, scale);
    if (this.combo >= 4) {
      ctx.save();
      ctx.rotate(this.now / 2200);
      ctx.fillStyle = withAlpha(PALETTE.saffron, 0.5);
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.moveTo(Math.cos(a - 0.09) * r * 0.8, Math.sin(a - 0.09) * r * 0.8);
        ctx.lineTo(Math.cos(a) * r * 1.75, Math.sin(a) * r * 1.75);
        ctx.lineTo(Math.cos(a + 0.09) * r * 0.8, Math.sin(a + 0.09) * r * 0.8);
      }
      ctx.fill();
      ctx.restore();
    }
    // An eight-pointed star, as on Iznik tiles: two squares turned against each other.
    const star = (radius: number): void => {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 === 0 ? radius : radius * 0.78;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
    };
    ctx.shadowColor = withAlpha(PALETTE.navyDeep, 0.35);
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1.5;
    star(r);
    ctx.fillStyle = PALETTE.navy;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    star(r * 0.86);
    const glaze = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    glaze.addColorStop(0, mix(color, PALETTE.white, 0.45));
    glaze.addColorStop(1, color);
    ctx.fillStyle = glaze;
    ctx.fill();
    // The time left as a thin bright ring around the count.
    const left = clamp01(1 - elapsed / COMBO_WINDOW_MS);
    if (left > 0) {
      ctx.strokeStyle = withAlpha(PALETTE.white, 0.85);
      ctx.lineWidth = Math.max(1.4, r * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      ctx.stroke();
    }
    const size = Math.round(r * (this.combo >= 10 ? 0.62 : 0.78));
    ctx.font = `700 ${size}px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, size * 0.24);
    ctx.strokeStyle = PALETTE.navy;
    const label = `\u00d7${this.combo}`;
    ctx.strokeText(label, 0, size * 0.04);
    ctx.fillStyle = PALETTE.creamLight;
    ctx.fillText(label, 0, size * 0.04);
    ctx.restore();
  }

  private drawSprites(layout: GameLayout): void {
    const ctx = this.ctx;
    const waiting = new Set(this.state.mode === 'orderedReveal' ? waitingColors(this.state) : []);
    const moving = (s: TileSprite): number => Number(s.grouped || s.motion !== null);
    const ordered = [...this.sprites.values()].sort((a, b) => moving(a) - moving(b));
    for (const sprite of ordered) {
      const name = this.palette[sprite.color];
      if (!name) continue;
      let scaleX = 1;
      let scaleY = 1;
      const landT = (this.now - sprite.landedAt) / LAND_SQUASH_MS;
      if (landT >= 0 && landT < 1) {
        const squash = Math.sin(landT * Math.PI) * (1 - landT) * 0.24;
        scaleX += squash;
        scaleY -= squash;
      } else if (sprite.motion?.arc) {
        const progress = clamp01((this.now - sprite.motion.start) / sprite.motion.duration);
        const stretch = Math.sin(progress * Math.PI) * 0.08;
        scaleX -= stretch;
        scaleY += stretch;
      }
      const isWaiting = waiting.has(sprite.color) && !sprite.grouped && !sprite.motion;
      this.tiles.draw(ctx, name, sprite.x, sprite.y, sprite.size, 'top', {
        scaleX,
        scaleY,
        rotation: sprite.rotation,
        alpha: isWaiting ? 0.7 : 1,
      });
      if (sprite.gold && !sprite.grouped) {
        drawGoldRim(ctx, sprite.x, sprite.y, sprite.size * scaleX, this.now);
      }
      if (isWaiting) this.drawWaitingMark(layout, sprite.x, sprite.y - sprite.size * 0.58);
    }
  }

  private drawWaitingMark(layout: GameLayout, x: number, y: number): void {
    const ctx = this.ctx;
    const r = layout.slot * 0.13;
    ctx.fillStyle = PALETTE.navy;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.saffron;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * r * 0.5, y, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function mosaicSource(state: GameState): MosaicSource {
  return {
    width: state.level.width,
    height: state.level.height,
    cells: state.level.cells,
    palette: state.level.definition.palette,
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Old stacks shrink away in the first half of a shuffle, new ones pop in during the second. */
function shuffleScale(progress: number, stagger: number): number {
  if (progress >= 1) return 1;
  if (progress < 0.5) return Math.max(0, 1 - ease.inQuad(Math.min(1, progress * 2 + stagger)));
  return Math.max(0, ease.outBack(Math.max(0, (progress - 0.5) * 2 - stagger)));
}
