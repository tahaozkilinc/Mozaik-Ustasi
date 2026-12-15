import { Capacitor } from '@capacitor/core';

export type HapticCue = 'light' | 'medium' | 'success' | 'error';

const VIBRATION_MS: Record<HapticCue, number | number[]> = {
  light: 8,
  medium: 18,
  success: [12, 40, 18],
  error: [30, 30, 30],
};

/**
 * Native Capacitor Haptics on devices, navigator.vibrate on the web, and silence
 * everywhere else. Failures are swallowed: haptics are never worth an error.
 */
export class HapticsService {
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  fire(cue: HapticCue): void {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void this.native(cue).catch(() => undefined);
      return;
    }
    try {
      navigator.vibrate?.(VIBRATION_MS[cue]);
    } catch {
      // Some embedded browsers expose vibrate but throw when called.
    }
  }

  private async native(cue: HapticCue): Promise<void> {
    const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
    if (cue === 'light') await Haptics.impact({ style: ImpactStyle.Light });
    else if (cue === 'medium') await Haptics.impact({ style: ImpactStyle.Medium });
    else if (cue === 'success') await Haptics.notification({ type: NotificationType.Success });
    else await Haptics.notification({ type: NotificationType.Error });
  }
}
