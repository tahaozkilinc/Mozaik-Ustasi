import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { registerGameProbe } from '../../app/testHooks';
import {
  applyBooster,
  BOOSTER_KINDS,
  canRescue,
  rescue,
  type BoosterKind,
} from '../../core/boosters';
import { TRIPLE_SIZE } from '../../core/constants';
import { dailyLevel, dateKey } from '../../core/daily';
import { BOOSTER_PRICES, DAILY_REWARD_COINS, LEVEL_REWARD_COINS } from '../../core/economy';
import {
  canTake,
  createGame,
  sealLeft,
  tapStack,
  type GameState,
  type Transition,
} from '../../core/game';
import {
  prepareLevel,
  VEILED_FROM_LEVEL,
  type LevelDefinition,
  type RevealMode,
} from '../../core/level';
import { cityOfLevel } from '../../core/meta';
import { finalScore, starsFor } from '../../core/score';
import {
  completeDaily,
  completeLevel,
  highestUnlockedLevel,
  isLevelCompleted,
  markTipsSeen,
  payForBooster,
  homeCity,
  recordAttempt,
  recordLevelScore,
} from '../../core/profile';
import { createRng } from '../../core/rng';
import { breakStreak, chestStatus, streakAfterWin, streakBonus } from '../../core/rewards';
import { COACHED_LEVELS, coachStep } from '../../core/coach';
import { BOOSTER_UNLOCK_LEVEL, boosterUnlocked, GOLD_TILE_COINS, tipsFor } from '../../core/tips';
import { shouldShowInterstitial } from '../../core/adPolicy';
import { LEVEL_COUNT, levelByNumber } from '../../levels';
import type { BoosterSource } from '../../services/analytics/AnalyticsService';
import { coinBadge, iconButton, shake, updateCoinBadge } from '../../ui/components';
import { toast } from '../../ui/dialog';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { formatNumber } from '../../ui/format';
import { mountWorld } from '../../ui/world';
import { cityPattern } from '../../ui/ornament';
import { CITY_TONES } from '../../ui/theme';
import { acquireBooster, watchRewarded } from './boosterFlow';
import { GameView, type ViewCue } from './GameView';
import { CoachOverlay } from './coachOverlay';
import { showHowToDialog } from './howtoDialog';
import { HintBanner } from './hints';
import { showFailPanel, showPausePanel, showWinPanel } from './panels';
import { showTipDialog } from './tipDialog';
import { renderScale, STAGE_EVENT, stageScale } from '../../ui/stage';

export type GameTarget =
  { readonly kind: 'level'; readonly number: number } | { readonly kind: 'daily' };

const MAX_DEVICE_PIXEL_RATIO = 3;
/** Onboarding levels that ring the next good move while the player follows it. */
/** How long the lesson's timed lines stay. */
const COACH_SHORT_MS = 2800;
const COACH_LONG_MS = 4600;
const HINT_SHORT_MS = 3200;
const HINT_LONG_MS = 4500;
const INTRO_MS = 2600;
const INTRO_OUT_MS = 450;

const FAIL_REASONS = { full: 'basket_full', cracked: 'tile_cracked', stuck: 'no_move' } as const;

const CUE_FEEDBACK: Record<ViewCue, Parameters<AppContext['feedback']>> = {
  tap: ['tap', 'light'],
  land: ['land'],
  triple: ['triple', 'medium'],
  combo: ['combo', 'success'],
  danger: ['danger', 'error'],
  paint: ['paint'],
  win: ['win', 'success'],
  fail: ['fail', 'error'],
  booster: ['booster', 'medium'],
};

function loadDefinition(target: GameTarget): LevelDefinition {
  if (target.kind === 'daily') return dailyLevel(dateKey(new Date()));
  const definition = levelByNumber(target.number) ?? levelByNumber(1);
  if (!definition) throw new Error('no levels bundled');
  return definition;
}

export function createGameScene(ctx: AppContext, target: GameTarget): Scene {
  const { t } = ctx;
  const definition = loadDefinition(target);
  const level = prepareLevel(definition);
  const mode: RevealMode = ctx.flags.orderedReveal ? 'orderedReveal' : 'classic';
  const rng = createRng((Date.now() ^ (definition.number * 7919)) >>> 0);
  let state: GameState = createGame(level, mode);
  let boostersUsed = 0;
  let finished = false;
  const startedAt = performance.now();
  const isDaily = target.kind === 'daily';
  // A new campaign level carries the master's streak: free boosters for this level only,
  // and leaving or failing it puts the streak at stake.
  const frontier = !isDaily && !isLevelCompleted(ctx.save, definition.number);
  const streakAtStart = frontier ? ctx.save.winStreak : 0;
  const freeUses: Record<BoosterKind, number> = {
    undo: 0,
    shuffle: 0,
    extraSlot: 0,
    masterHand: 0,
    ...streakBonus(streakAtStart),
  };
  const streakAtStake = (): number => (frontier ? ctx.save.winStreak : 0);
  // Boosters unlock by campaign progress; a daily follows the furthest level reached.
  const unlockLevel = isDaily ? highestUnlockedLevel(ctx.save, LEVEL_COUNT) : definition.number;
  const locked = (kind: BoosterKind): boolean =>
    !ctx.save.devUnlockAll && !boosterUnlocked(kind, unlockLevel);
  // A streak gift of a booster not yet unlocked would be a button that cannot be pressed.
  for (const kind of BOOSTER_KINDS) if (locked(kind)) freeUses[kind] = 0;
  let goldCollected = 0;
  const loseStreak = (): void => {
    if (frontier) ctx.update(breakStreak);
  };

  ctx.update((save) => recordAttempt(save, definition.id));
  ctx.services.analytics.track({
    name: 'level_start',
    params: { level: definition.id, mode, attempt: ctx.save.attempts[definition.id] ?? 1 },
  });

  // ---- DOM ---------------------------------------------------------------------
  const coins = coinBadge(t, ctx.save.coins);
  const scoreLabel = h('span', {
    className: 'game-score',
    attrs: { 'data-testid': 'score', 'aria-live': 'off' },
    text: formatNumber(0, ctx.locale),
  });
  const styleLabel = definition.artifact
    ? t(`artifact.${definition.artifact}`)
    : definition.landmark
      ? `${t('style.silhouette')}: ${t(`landmark.${definition.landmark}`)}`
      : t(`style.${definition.style}`);
  const title = h(
    'div',
    { className: 'game-title' },
    h('strong', { text: isDaily ? t('home.daily') : t('common.levelN', { n: definition.number }) }),
    h(
      'span',
      { className: 'game-subtitle' },
      h('span', { className: 'game-style', text: styleLabel }),
      h('span', { className: 'game-score-wrap', html: icon('spark') }, scoreLabel),
    ),
  );
  const showScore = (points: number): void => {
    scoreLabel.textContent = formatNumber(points, ctx.locale);
    scoreLabel.classList.remove('bump');
    void scoreLabel.offsetWidth;
    scoreLabel.classList.add('bump');
  };
  const canvas = h('canvas', {
    attrs: { role: 'img', 'aria-label': t('a11y.board'), 'data-testid': 'board' },
  });
  const hint = new HintBanner();
  const coach = new CoachOverlay();
  const host = h('div', { className: 'game-canvas-host' }, canvas, coach.element, hint.element);
  /** Set by the lesson below: moves the hand when the board is laid out again. */
  let relayCoach = (): void => undefined;
  const boosterButtons = new Map<BoosterKind, HTMLButtonElement>();
  const boosterBar = h('nav', { className: 'booster-bar' });
  for (const kind of BOOSTER_KINDS) {
    const element = h('button', {
      className: 'booster',
      attrs: {
        type: 'button',
        'data-testid': `booster-${kind}`,
        'aria-label': t(`booster.${kind}`),
      },
      html: icon(kind),
      on: { click: () => void useBooster(kind) },
    });
    element.append(
      h('span', { className: 'name', text: t(`booster.${kind}`) }),
      h('span', { className: 'count' }),
    );
    if (locked(kind)) element.classList.add('locked');
    boosterButtons.set(kind, element);
    boosterBar.append(element);
  }
  // Each level is played against its city's sky and the tile pattern its craft is known for.
  const sceneCity = isDaily
    ? homeCity(ctx.save)
    : (cityOfLevel(definition.number)?.city ?? 'ottoman');
  const tone = CITY_TONES[sceneCity];
  const element = h(
    'main',
    {
      className: 'screen game',
      attrs: {
        'data-city': sceneCity,
        style: `--sky:${tone.sky};--accent:${tone.accent};--game-pattern:${cityPattern(sceneCity, tone.accent)}`,
      },
    },
    h('div', { className: 'game-world', attrs: { 'aria-hidden': 'true' } }),
    h(
      'header',
      { className: 'game-top' },
      iconButton('pause', t('game.pause'), () => void pause(), 'pause'),
      title,
      coins,
    ),
    host,
    boosterBar,
  );
  // The level is played in its city's open air: the sky of the hour above, its mountains
  // and water low behind the basket. The land is set far away so the board stays calm.
  const stopWorld = mountWorld(
    element.querySelector<HTMLElement>('.game-world')!,
    sceneCity,
    () => ctx.save.settings,
    (width, height) => ({
      mode: 'game',
      horizon: height * 0.74,
      unit: Math.max(0.8, Math.min(width / 400, height / 700)),
      lift: 1.15,
    }),
    (phase) => {
      element.dataset.phase = phase;
    },
  );

  const refreshWallet = (): void => {
    updateCoinBadge(coins, ctx.save.coins);
    for (const [kind, button] of boosterButtons) {
      const free = freeUses[kind];
      const owned = ctx.save.boosters[kind] + free;
      const badge = button.querySelector('.count');
      if (!badge) continue;
      if (locked(kind)) {
        badge.innerHTML = icon('lock');
        continue;
      }
      badge.textContent = owned > 0 ? String(owned) : '+';
      badge.classList.toggle('plus', owned === 0);
      badge.classList.toggle('gift', free > 0);
    }
  };
  refreshWallet();

  // ---- view ----------------------------------------------------------------------
  const view = new GameView(state, {
    canvas,
    colorblind: ctx.save.settings.colorblind,
    nextLabel: t('game.next'),
    comboLabel: (n) => t('game.combo', { n }),
    shake: ctx.save.settings.shake && !matchMedia('(prefers-reduced-motion: reduce)').matches,
    onCue: (cue, strength) => {
      const [sound, haptic] = CUE_FEEDBACK[cue];
      ctx.feedback(sound, haptic, strength);
    },
    onScore: showScore,
    onGold: (count) => {
      goldCollected += count;
    },
    goldLabel: (count) => `+${count * GOLD_TILE_COINS}`,
  });
  // The board is drawn in the column's own pixels; on a scaled column (tablets) the canvas
  // gets more pixels per CSS pixel so it stays sharp.
  const fitCanvas = (): void => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width === 0 || height === 0) return;
    view.resize(width, height, renderScale(MAX_DEVICE_PIXEL_RATIO));
    hint.anchor(view.hintBottom());
    relayCoach();
  };
  // Leaving the app (a call, the home button) stops the combo clock like the pause button.
  const onVisibility = (): void => {
    if (document.hidden) view.hold('away');
    else view.release('away');
  };
  document.addEventListener('visibilitychange', onVisibility);
  const resizeObserver = new ResizeObserver(fitCanvas);
  resizeObserver.observe(host);
  window.addEventListener(STAGE_EVENT, fitCanvas);

  // ---- onboarding ------------------------------------------------------------------
  // Levels 1 and 2 are a lesson: a hand points at the tile to take and a line says why,
  // worked out again after every move (core/coach.ts). Level 1 walks through the first
  // triple; after that, and in level 2, the coach speaks only when the basket fills up.
  const coached = !isDaily && definition.number <= COACHED_LEVELS;
  let taught = definition.number > 1;
  /** A timed message is showing; the coach waits for it. */
  let coachPaused = false;
  const updateCoach = (): void => {
    if (!coached) return;
    if (finished || state.status !== 'playing') {
      coach.hide();
      view.setHint(-1);
      if (!coachPaused) hint.hide();
      return;
    }
    if (coachPaused) return;
    const step = coachStep(state, taught);
    const at = step && step.stack >= 0 ? view.tapPoint(step.stack) : null;
    coach.point(at);
    view.setHint(step && step.stack >= 0 ? step.stack : -1);
    const warning = step?.kind === 'basketWarn' || step?.kind === 'lastSlot';
    coach.outline(warning ? view.basketBox() : null, true);
    hint.element.classList.toggle('alarm', step?.kind === 'lastSlot');
    if (step) hint.show(t(`coach.${step.kind}`));
    else hint.hide();
  };
  /** A message that holds the coach for a moment, then hands back to it. */
  const coachSay = (text: string, ms: number, basket = false): Promise<void> => {
    coachPaused = true;
    coach.point(null);
    view.setHint(-1);
    coach.outline(basket ? view.basketBox() : null);
    hint.element.classList.remove('alarm');
    hint.show(text);
    return new Promise((resolve) =>
      window.setTimeout(() => {
        coachPaused = false;
        coach.outline(null);
        updateCoach();
        resolve();
      }, ms),
    );
  };
  if (coached) hint.element.classList.add('coach-line');
  relayCoach = updateCoach;
  if (coached && definition.number === 2) {
    void coachSay(t('coach.level2'), COACH_LONG_MS, true);
  } else if (coached) {
    updateCoach();
  } else if (mode === 'orderedReveal' && !isDaily && definition.number <= 3) {
    hint.show(t('game.hintOrdered'), HINT_LONG_MS);
  } else if (!isDaily && definition.number === VEILED_FROM_LEVEL) {
    hint.show(t('game.hintVeiled'), HINT_LONG_MS + 1500);
  }
  let dismissIntro = (): void => undefined;
  void openLevel();

  /** Cards for anything new on this board come first; the level notices follow them. */
  async function openLevel(): Promise<void> {
    // The very first level opens with the rules on one card, once.
    if (!isDaily && definition.number === 1 && !ctx.save.seenTips.includes('howto')) {
      await showHowToDialog(ctx);
      ctx.update((save) => markTipsSeen(save, ['howto']));
      if (finished) return;
    }
    const tips = tipsFor(definition, unlockLevel, ctx.save.seenTips);
    for (const tip of tips) {
      if (finished) return;
      await showTipDialog(ctx, tip);
      ctx.update((save) => markTipsSeen(save, [tip]));
    }
    if (!finished) showIntro();
  }

  /** A hard level and a running streak are announced as the level opens, then fade. */
  function showIntro(): void {
    const hard = !isDaily && definition.difficulty === 'hard';
    if (!hard && streakAtStart === 0) return;
    const card = h('div', {
      className: `level-intro${hard ? ' hard' : ''}`,
      attrs: { 'data-testid': 'level-intro', 'aria-live': 'polite' },
    });
    if (hard) {
      card.append(
        h(
          'div',
          { className: 'intro-hard', attrs: { 'data-testid': 'intro-hard' } },
          h('strong', { text: t('game.hard') }),
          h('small', { text: t('game.hardSub') }),
        ),
      );
    }
    if (streakAtStart > 0) {
      const gifts = h('span', { className: 'intro-gifts' });
      for (const kind of BOOSTER_KINDS) {
        if (freeUses[kind] > 0) gifts.insertAdjacentHTML('beforeend', icon(kind));
      }
      card.append(
        h(
          'div',
          { className: 'intro-streak', attrs: { 'data-testid': 'intro-streak' } },
          h('span', { className: 'intro-flame', html: icon('flame') }),
          h(
            'span',
            { className: 'intro-streak-text' },
            h('strong', { text: t('streak.banner', { n: streakAtStart }) }),
            h('small', { text: t('streak.gift') }),
          ),
          gifts,
        ),
      );
    }
    host.append(card);
    // It leaves on its own, or as soon as the player starts: the notice never waits on them.
    let gone = false;
    dismissIntro = (): void => {
      if (gone) return;
      gone = true;
      card.classList.add('leaving');
      window.setTimeout(() => card.remove(), INTRO_OUT_MS);
    };
    window.setTimeout(dismissIntro, INTRO_MS);
  }

  // ---- state changes ---------------------------------------------------------------
  const commit = (transition: Transition): void => {
    const previous = state;
    state = transition.state;
    view.apply(transition, previous);
    if (previous.moves === 0 && state.moves > 0) dismissIntro();
    if (coached && !taught && transition.events.some((e) => e.type === 'tripleResolved')) {
      // The first triple of the first level: say what just happened, then hand over.
      taught = true;
      void coachSay(t('coach.painted'), COACH_SHORT_MS).then(() =>
        state.status === 'playing' ? coachSay(t('coach.yourTurn'), COACH_LONG_MS, true) : undefined,
      );
    } else {
      updateCoach();
    }
    if (state.status === 'won' || state.status === 'lost') void settleOutcome();
  };

  // A tile is taken when the finger lifts, not when it lands: touching a tile and sliding
  // off it before lifting changes nothing, so a wrong touch can always be taken back.
  let press: { pointer: number; stack: number } | null = null;
  const stackUnder = (event: PointerEvent): number => {
    const rect = canvas.getBoundingClientRect();
    const scale = stageScale();
    return view.hitStack((event.clientX - rect.left) / scale, (event.clientY - rect.top) / scale);
  };
  const canPlay = (): boolean => !finished && !ctx.dialogs.isOpen && state.status === 'playing';
  const release = (): void => {
    press = null;
    view.setPressed(-1);
  };
  const onPointerDown = (event: PointerEvent): void => {
    if (press || !canPlay()) return;
    const stack = stackUnder(event);
    if (stack < 0) return;
    press = { pointer: event.pointerId, stack };
    view.setPressed(stack);
    // Keep hearing this finger even if it slides off the canvas.
    canvas.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent): void => {
    if (!press || event.pointerId !== press.pointer) return;
    view.setPressed(stackUnder(event) === press.stack ? press.stack : -1);
  };
  const onPointerUp = (event: PointerEvent): void => {
    if (!press || event.pointerId !== press.pointer) return;
    const { stack } = press;
    release();
    if (stackUnder(event) !== stack || !canPlay()) return;
    const transition = tapStack(state, stack);
    if (!transition) {
      explainBlocked(stack);
      return;
    }
    commit(transition);
  };
  /** A sealed tile does not move: its seal wiggles and the banner says what opens it. */
  const explainBlocked = (stack: number): void => {
    const top = state.stacks[stack]?.at(-1);
    if (!top || canTake(state, stack)) return;
    view.nudgeSeal(stack);
    ctx.feedback('danger', 'light');
    hint.show(t('game.sealed', { n: sealLeft(state, top) }), HINT_SHORT_MS);
  };
  const onPointerCancel = (event: PointerEvent): void => {
    if (press && event.pointerId === press.pointer) release();
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);

  async function useBooster(kind: BoosterKind): Promise<void> {
    const button = boosterButtons.get(kind);
    if (finished || ctx.dialogs.isOpen || state.status !== 'playing') return;
    if (locked(kind)) {
      if (button) shake(button);
      toast(ctx.root, t('booster.locked', { n: BOOSTER_UNLOCK_LEVEL[kind] }));
      return;
    }
    // Check before paying: a booster that would change nothing is never charged.
    if (!applyBooster(state, kind, rng)) {
      if (button) shake(button);
      toast(ctx.root, t('booster.notNow'));
      return;
    }
    let source: BoosterSource | null;
    if (freeUses[kind] > 0) {
      freeUses[kind]--;
      source = 'streak_gift';
    } else {
      view.hold('booster');
      source = await acquireBooster(ctx, kind);
      view.release('booster');
    }
    refreshWallet();
    if (!source) return;
    const transition = applyBooster(state, kind, rng);
    if (!transition) return;
    boostersUsed++;
    trackBooster(kind, source);
    commit(transition);
  }

  function trackBooster(kind: BoosterKind, source: BoosterSource): void {
    ctx.services.analytics.track({
      name: 'booster_used',
      params: { level: definition.id, booster: kind, source },
    });
  }

  async function pause(): Promise<void> {
    if (finished || ctx.dialogs.isOpen) return;
    ctx.feedback('button', 'light');
    const atStake = state.moves > 0 ? streakAtStake() : 0;
    view.hold('pause');
    const choice = await showPausePanel(ctx, atStake);
    // The rules card keeps the hourglass stopped until it is closed.
    if (choice === 'howto') await showHowToDialog(ctx);
    view.release('pause');
    if (choice !== 'resume' && choice !== 'howto' && atStake > 0) loseStreak();
    if (choice === 'restart') ctx.navigate(currentRoute());
    else if (choice === 'home') ctx.navigate({ name: 'home' });
  }

  const currentRoute = (): Parameters<AppContext['navigate']>[0] =>
    isDaily ? { name: 'daily' } : { name: 'level', number: definition.number };

  // ---- outcomes --------------------------------------------------------------------
  let settling = false;
  async function settleOutcome(): Promise<void> {
    if (settling) return;
    settling = true;
    await view.whenSettled();
    settling = false;
    if (state.status === 'won') await onWin();
    else if (state.status === 'lost') await onFail();
  }

  async function onWin(): Promise<void> {
    if (finished) return;
    finished = true;
    hint.hide();
    const seconds = Math.round((performance.now() - startedAt) / 1000);
    ctx.services.analytics.track({
      name: 'level_complete',
      params: { level: definition.id, mode, moves: state.moves, seconds, boosters: boostersUsed },
    });
    const score = finalScore(view.score, boostersUsed);
    const triples = level.tilesByColor.reduce((sum, n) => sum + n, 0) / TRIPLE_SIZE;
    const stars = starsFor(score, triples);
    let previousBest: number | null = null;
    let newBest = false;
    if (!isDaily) {
      const result = recordLevelScore(ctx.save, definition.number, { score, stars });
      ctx.update(() => result.save);
      previousBest = result.previous?.score ?? null;
      newBest = result.improved;
    }
    let reward: number;
    let city = null;
    let foundation = false;
    let streak: number | null = null;
    if (isDaily) {
      const key = dateKey(new Date());
      const prize = DAILY_REWARD_COINS + goldCollected * GOLD_TILE_COINS;
      reward = ctx.save.dailyCompleted.includes(key) ? 0 : prize;
      ctx.update((save) => completeDaily(save, key, prize));
    } else {
      const firstTime = !isLevelCompleted(ctx.save, definition.number);
      const base = LEVEL_REWARD_COINS[definition.difficulty] + goldCollected * GOLD_TILE_COINS;
      const before = ctx.save.coins;
      ctx.update((save) => completeLevel(save, definition.number, base));
      reward = ctx.save.coins - before;
      const place = cityOfLevel(definition.number);
      city = firstTime ? (place?.city ?? null) : null;
      foundation = place?.step === 0;
      if (firstTime) {
        ctx.update((save) => streakAfterWin(save, true));
        streak = ctx.save.winStreak;
      }
    }
    refreshWallet();
    const hasNext = !isDaily && definition.number < LEVEL_COUNT;
    const choice = await showWinPanel(ctx, {
      title: isDaily ? t('win.dailyTitle') : t('win.title'),
      mosaic: {
        width: level.width,
        height: level.height,
        cells: level.cells,
        palette: definition.palette,
      },
      coins: reward,
      gold: goldCollected,
      city,
      foundation,
      streak,
      chest: isDaily ? null : chestStatus(ctx.save),
      hasNext,
      bestCombo: view.bestCombo,
      score,
      stars,
      previousBest,
      newBest,
      museumNote: definition.artifact ? t(`artifact.${definition.artifact}.note`) : null,
    });
    if (choice === 'next') {
      await maybeInterstitial();
      ctx.navigate({ name: 'level', number: definition.number + 1 });
    } else {
      ctx.navigate({ name: 'home' });
    }
  }

  async function maybeInterstitial(): Promise<void> {
    const save = ctx.save;
    const show = shouldShowInterstitial({
      completedLevel: definition.number,
      lastInterstitialLevel: save.lastInterstitialLevel,
      adsRemoved: save.adsRemoved,
      adReady: ctx.services.ads.isReady('interstitial'),
    });
    if (!show) return;
    ctx.update((s) => ({ ...s, lastInterstitialLevel: definition.number }));
    await ctx.services.ads.show('interstitial', 'level_end');
  }

  async function onFail(): Promise<void> {
    const reason = state.lossReason ?? 'full';
    ctx.services.analytics.track({
      name: 'level_fail',
      params: { level: definition.id, mode, moves: state.moves, reason: FAIL_REASONS[reason] },
    });
    const price = BOOSTER_PRICES.extraSlot;
    const painted = state.paintedPerColor.reduce((sum, n) => sum + n, 0);
    const choice = await showFailPanel(ctx, {
      reason,
      canExtend: canRescue(state),
      adReady: ctx.services.ads.isReady('rewarded'),
      price,
      affordable: ctx.save.coins >= price,
      progress: level.segments.length > 0 ? painted / level.segments.length : 0,
      streak: streakAtStake(),
    });
    if (choice === 'retry') {
      loseStreak();
      ctx.navigate(currentRoute());
      return;
    }
    if (choice === 'home') {
      loseStreak();
      ctx.navigate({ name: 'home' });
      return;
    }
    let source: BoosterSource | null = null;
    if (choice === 'ad' && (await watchRewarded(ctx, 'continue'))) source = 'rewarded_ad';
    if (choice === 'coins') {
      const paid = payForBooster(ctx.save, 'extraSlot');
      if (paid) {
        ctx.update(() => paid);
        source = 'coins';
      }
    }
    refreshWallet();
    const transition = source ? rescue(state) : null;
    if (!source || !transition) {
      // Nothing was granted, so the loss still stands: offer the same choices again.
      await onFail();
      return;
    }
    boostersUsed++;
    trackBooster('extraSlot', source);
    commit(transition);
  }

  registerGameProbe({
    levelId: definition.id,
    state: () => state,
    tapPoint: (stack) => {
      const point = view.tapPoint(stack);
      if (!point) return null;
      const rect = canvas.getBoundingClientRect();
      const scale = stageScale();
      return { x: rect.left + point.x * scale, y: rect.top + point.y * scale };
    },
    settled: () => view.settled && !ctx.dialogs.isOpen,
    combo: () => view.runningCombo,
  });

  return {
    element,
    destroy: () => {
      finished = true;
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObserver.disconnect();
      window.removeEventListener(STAGE_EVENT, fitCanvas);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('lostpointercapture', onPointerCancel);
      view.destroy();
      hint.destroy();
      stopWorld();
      registerGameProbe(null);
    },
  };
}
