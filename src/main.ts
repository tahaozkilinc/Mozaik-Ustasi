import '@fontsource/el-messiri/400.css';
import '@fontsource/el-messiri/500.css';
import '@fontsource/el-messiri/600.css';
import '@fontsource/el-messiri/700.css';
import './ui/styles.css';
import { App } from './app/App';
import { listenForInstall } from './services/offline/install';
import { registerServiceWorker } from './services/offline/registerServiceWorker';
import { browserStorage } from './services/storage/keyValue';
import { StorageSaveStore } from './services/storage/storageSaveStore';
import { applyOrnaments } from './ui/ornament';
import { applyTheme } from './ui/theme';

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

async function main(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) throw new Error('#app missing');
  applyTheme(document.documentElement);
  applyOrnaments(document.documentElement);
  registerServiceWorker();
  listenForInstall();
  await loadCanvasFonts().catch(() => undefined);
  const storage = browserStorage();
  new App(root, new StorageSaveStore(storage), storage).start();
}

void main();
