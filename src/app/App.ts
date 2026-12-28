import { resolveFlags, type FeatureFlags } from '../config/flags';
import { cityOfLevel, type CityId } from '../core/meta';
import { homeCity } from '../core/profile';
import { lockDevState, withStartVolumes, type SaveData, type SaveStore } from '../core/save';
import {
  createTranslator,
  detectLocale,
  isLocale,
  isRightToLeft,
  type Locale,
  type Params,
  type Translate,
} from '../i18n';
import { FakeAdService } from '../services/ads/FakeAdService';
import { createNativeAds } from '../services/ads/nativeAds';
import { NoAdService } from '../services/ads/NoAdService';
import { TrackedAdService } from '../services/ads/TrackedAdService';
import { LocalQueueAnalytics } from '../services/analytics/LocalQueueAnalytics';
import { AudioService, type SoundCue } from '../services/audio/AudioService';
import { MusicService } from '../services/audio/music/MusicService';
import { HapticsService, type HapticCue } from '../services/haptics/HapticsService';
import { createNotificationService } from '../services/notifications/NotificationService';
import { planReminders, type Reminder } from '../core/reminders';
import { energyStatus, levelCostsEnergy, spendEnergy } from '../core/energy';
import { showEnergyDialog } from '../scenes/energy/energy';
import { ClosedStore } from '../services/purchase/ClosedStore';
import { FakePurchaseService } from '../services/purchase/FakePurchaseService';
import type { KeyValueStorage } from '../services/storage/keyValue';
import { DialogHost } from '../ui/dialog';
import { mountWorld } from '../ui/world';
import { confirmFakePurchase, presentFakeAd } from '../ui/overlays';
import type { AppContext, Services } from './context';
import type { Route, Scene } from './routes';
import { createScene } from './scenes';
import { installTestHooks } from './testHooks';

/** Composition root: owns the save, the services and whichever scene is on screen. */
/** Away this long, the phone app builds its sound again on the way back. */
const AUDIO_REBUILD_AFTER_MS = 700;

export class App implements AppContext {
  readonly dialogs: DialogHost;
  readonly services: Services;
  private current: { route: Route; scene: Scene } | null = null;
  private data: SaveData;
  private translate: Translate;
  private language: Locale;
  private backdrop: { city: CityId; stop: () => void } | null = null;

  constructor(
    readonly root: HTMLElement,
    private readonly store: SaveStore,
    storage: KeyValueStorage,
  ) {
    const loaded = withStartVolumes(store.load());
    this.data = __NATIVE__ ? lockDevState(loaded) : loaded;
    this.language = this.resolveLocale();
    this.translate = createTranslator(this.language);
    this.dialogs = new DialogHost(root);
    const analytics = new LocalQueueAnalytics(storage);
    const music = new MusicService();
    // The phone build talks to AdMob and sells nothing until real billing is connected;
    // the stand-in ad and purchase dialogs exist only in the web build.
    const fakeAds = __NATIVE__ ? null : new FakeAdService(() => presentFakeAd(root, this.t));
    const native = __NATIVE__
      ? createNativeAds({
          onOpen: () => music.setHidden(true),
          onClose: () => music.setHidden(document.hidden),
        })
      : null;
    this.services = {
      ads: new TrackedAdService(native?.ads ?? fakeAds ?? new NoAdService(), analytics),
      fakeAds,
      adPrivacy: native?.privacy ?? null,
      purchases: __NATIVE__
        ? new ClosedStore()
        : new FakePurchaseService((product) => confirmFakePurchase(this.dialogs, this.t, product)),
      analytics,
      audio: new AudioService(),
      music,
      haptics: new HapticsService(),
      notifications: createNotificationService(),
    };
    this.applySettings();
    // Browsers only allow audio after a gesture; the first touch anywhere unlocks it.
    root.addEventListener('pointerdown', () => this.unlockAudio(), { capture: true });
    // The phone app may play sound before the first touch, so music starts with the home screen.
    if (__NATIVE__) this.unlockAudio();
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hiddenAt = Date.now();
      // Back in front: the system may have stopped the sound meanwhile. In the phone app
      // the sound is rebuilt from scratch, since iOS can leave the old one silent while it
      // claims to be playing; in a browser waking it is enough.
      else if (__NATIVE__ && Date.now() - hiddenAt > AUDIO_REBUILD_AFTER_MS) this.rebuildAudio();
      else this.services.audio.wakeIfStarted();
      this.services.music.setHidden(document.hidden);
      this.planReminders(document.hidden);
    });
    installTestHooks(this);
  }

  get t(): Translate {
    return this.translate;
  }

  /**
   * Reminders are set as the player leaves and cleared when they come back, so one never
   * fires during play and each always reflects the latest progress.
   */
  private planReminders(leaving: boolean): void {
    const service = this.services.notifications;
    if (!service.available) return;
    const notes = leaving
      ? planReminders(this.data, new Date()).map((reminder) => ({
          id: reminder.id,
          at: reminder.at,
          // The words are built on the player's own numbers: energy, gift day, city progress.
          title: this.t(`notify.${reminder.text}.title`, reminderParams(reminder, this.t)),
          body: this.t(`notify.${reminder.text}.body`, reminderParams(reminder, this.t)),
        }))
      : [];
    void service.replaceAll(notes);
  }

  get locale(): Locale {
    return this.language;
  }

  get save(): SaveData {
    return this.data;
  }

  get flags(): FeatureFlags {
    return resolveFlags(this.data.flagOverrides);
  }

  get route(): Route | null {
    return this.current?.route ?? null;
  }

  update(change: (save: SaveData) => SaveData): void {
    const next = change(this.data);
    if (next === this.data) return;
    this.data = next;
    this.store.save(next);
  }

  start(route: Route = { name: 'home' }): void {
    this.navigate(route);
  }

  navigate(route: Route): void {
    if (route.name === 'level' && !this.payForLevel(route.number)) return;
    this.show(route);
  }

  /**
   * A campaign level past the free ones takes a point of energy as it starts. With none
   * left, the energy card opens over the current screen instead, and leads on from there.
   */
  private payForLevel(number: number): boolean {
    const now = Date.now();
    if (!levelCostsEnergy(this.data, number)) return true;
    if (energyStatus(this.data, now).energy > 0) {
      this.update((save) => spendEnergy(save, now));
      return true;
    }
    const from = this.current?.route.name;
    void showEnergyDialog(this, 'empty').then((choice) => {
      if (choice === 'refilled') this.navigate({ name: 'level', number });
      else if (choice === 'daily') this.navigate({ name: 'daily' });
      // From a finished board there is nothing left to do there: back home.
      else if (from === 'level' || from === 'daily') this.navigate({ name: 'home' });
    });
    return false;
  }

  private show(route: Route): void {
    this.dialogs.closeImmediately();
    this.current?.scene.destroy?.();
    this.current?.scene.element.remove();
    const scene = createScene(this, route);
    this.current = { route, scene };
    this.root.prepend(scene.element);
    const city = this.musicFor(route);
    if (city) this.services.music.play(city);
    this.paintBackdrop(city ?? this.backdrop?.city ?? homeCity(this.data));
  }

  /**
   * On screens wider than the phone column, the page around it shows the city's whole
   * landscape, so the game sits in a world instead of a grey margin.
   */
  private paintBackdrop(city: CityId): void {
    if (this.backdrop?.city === city) return;
    this.backdrop?.stop();
    let host = document.querySelector<HTMLElement>('.world-backdrop');
    if (!host) {
      host = document.createElement('div');
      host.className = 'world-backdrop';
      host.setAttribute('aria-hidden', 'true');
      this.root.before(host);
    }
    const column = (): number => this.root.getBoundingClientRect().width;
    const stop = mountWorld(
      host,
      city,
      () => this.data.settings,
      (width, height) => {
        const half = column() / 2 + 24;
        return {
          mode: 'backdrop',
          horizon: height * 0.66,
          unit: Math.max(1.1, height / 560),
          lift: 1.5,
          avoid: [[width / 2 - half, width / 2 + half]],
        };
      },
      (phase) => {
        document.body.dataset.phase = phase;
      },
    );
    this.backdrop = { city, stop };
  }

  refresh(): void {
    this.language = this.resolveLocale();
    this.translate = createTranslator(this.language);
    this.applySettings();
    if (this.current) this.show(this.current.route);
  }

  feedback(sound: SoundCue, haptic?: HapticCue, strength?: number): void {
    this.services.audio.play(sound, strength);
    if (haptic) this.services.haptics.fire(haptic);
  }

  /** Home plays the home city, a level plays its own city; other screens keep the tune. */
  private musicFor(route: Route): CityId | null {
    switch (route.name) {
      case 'home':
      case 'daily':
        return homeCity(this.data);
      case 'level':
        return cityOfLevel(route.number)?.city ?? homeCity(this.data);
      default:
        return null;
    }
  }

  private rebuildAudio(): void {
    const { audio, music } = this.services;
    music.detach();
    audio.rebuild();
    const graph = audio.graph;
    if (graph) music.attach(graph.context, graph.input);
  }

  private unlockAudio(): void {
    const { audio, music } = this.services;
    audio.unlock();
    const graph = audio.graph;
    if (graph) music.attach(graph.context, graph.input);
  }

  private resolveLocale(): Locale {
    const chosen = this.data.settings.language;
    return isLocale(chosen) ? chosen : detectLocale(navigator.languages);
  }

  private applySettings(): void {
    const { settings } = this.data;
    this.services.audio.setEnabled(settings.sound);
    this.services.audio.setVolume(settings.soundVolume);
    this.services.music.setEnabled(settings.music);
    this.services.music.setVolume(settings.musicVolume);
    this.services.haptics.setEnabled(settings.haptics);
    document.documentElement.lang = this.language;
    document.documentElement.dir = isRightToLeft(this.language) ? 'rtl' : 'ltr';
    document.title = this.translate('app.title');
  }
}

/** The values a reminder's words are filled with. */
function reminderParams(reminder: Reminder, t: Translate): Params {
  const { facts } = reminder;
  return {
    city: t(`city.${facts.city}`),
    level: facts.level,
    left: facts.left,
    percent: facts.percent,
    stars: facts.stars,
    done: facts.done,
    total: facts.total,
    energy: facts.energy,
    day: facts.giftDay,
    days: facts.giftDays,
  };
}
