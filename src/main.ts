import { START_SOUND_VOLUME } from './core/save';
import '@fontsource/el-messiri/400.css';
import '@fontsource/el-messiri/500.css';
import '@fontsource/el-messiri/600.css';
import '@fontsource/el-messiri/700.css';
import './ui/styles.css';
import { App } from './app/App';
import { installStage } from './ui/stage';
import { registerServiceWorker } from './services/offline/registerServiceWorker';
import { browserStorage } from './services/storage/keyValue';
import { StorageSaveStore } from './services/storage/storageSaveStore';
import { applyOrnaments } from './ui/ornament';
import { applyTheme } from './ui/theme';
import { playIntro } from './ui/intro/intro';
import { useAmbientAudioSession } from './services/audio/context';

const FONT_WAIT_MS = 1500;
const CANVAS_FONT_WEIGHTS = ['600', '700'];

/** Canvas text never triggers a webfont download, so the faces the board uses are requested up front. */
async function loadCanvasFonts(): Promise<void> {
  const loads = CANVAS_FONT_WEIGHTS.map((weight) =>
    document.fonts.load(`${weight} 16px "El Messiri"`),
  );
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, FONT_WAIT_MS));
  await Promise.race([Promise.all(loads).then(() => undefined), timeout]);
}

/**
 * The intro plays at every start, except for the browser checks and store captures, which
 * set the test flag and expect the home screen at once; `?intro=1` brings it back for them.
 */
function wantsIntro(): boolean {
  const asked = new URLSearchParams(location.search).get('intro');
  if (asked !== null) return asked === '1';
  if (__NATIVE__) return true;
  try {
    return localStorage.getItem('mozaik.testHooks') !== '1';
  } catch {
    return true;
  }
}

async function main(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) throw new Error('#app missing');
  // The intro goes up first, over the launch screen's cream, and plays while the fonts load
  // and the home screen is drawn underneath.
  const storage = browserStorage();
  const store = new StorageSaveStore(storage);
  useAmbientAudioSession();
  if (wantsIntro()) {
    const { settings } = store.load();
    void playIntro(document.body, {
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      volume: settings.sound ? START_SOUND_VOLUME : 0,
    });
  }
  installStage(root);
  applyTheme(document.documentElement);
  applyOrnaments(document.documentElement);
  registerServiceWorker();
  await loadCanvasFonts().catch(() => undefined);
  new App(root, store, storage).start();
}

void main();
