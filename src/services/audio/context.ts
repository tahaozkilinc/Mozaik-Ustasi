/**
 * The one audio context of the app. Phones handle a single long-lived context far better
 * than several: iOS in particular may leave a second one silent, so the intro chime, the
 * sound effects and the music all play through this one.
 */
let shared: AudioContext | null = null;

export function sharedAudioContext(): AudioContext | null {
  if (shared && shared.state !== 'closed') return shared;
  const Ctor = (window as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Ctor) return null;
  try {
    shared = new Ctor({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
  // When the system lets go of the sound (a call ends, a notification has played) the
  // context is not always started again by itself: ask for it while the game is in front.
  const context = shared;
  context.addEventListener('statechange', () => {
    if (context.state === 'running' || context.state === 'closed' || document.hidden) return;
    window.setTimeout(() => wakeAudio(context), 300);
  });
  return shared;
}

/**
 * Drops the app's context for good, so the next sharedAudioContext() makes a fresh one.
 * iOS can leave a context that came back from an interruption reporting 'running' while it
 * plays nothing at all; a new context is the only cure that always works.
 */
export function discardAudioContext(): void {
  const old = shared;
  shared = null;
  if (old && old.state !== 'closed') void old.close().catch(() => undefined);
}

/**
 * Brings a stopped context back. Browsers start it 'suspended' until a touch, and iOS sets
 * it 'interrupted' whenever something else takes the sound (a call, Siri, a notification,
 * another app); either way it stays silent until it is asked to resume.
 */
export function wakeAudio(context: BaseAudioContext): void {
  if (context.state === 'running' || context.state === 'closed') return;
  if (context instanceof AudioContext) void context.resume().catch(() => undefined);
}

/**
 * Game sound on iOS: it mixes with the player's own music instead of stopping it, and it
 * follows the ring/silent switch, as Apple asks of games. Only where the browser offers it.
 */
export function useAmbientAudioSession(): void {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (!session) return;
  try {
    session.type = 'ambient';
  } catch {
    // An older web view without the setting keeps its default.
  }
}
