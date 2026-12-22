import { Capacitor } from '@capacitor/core';

export interface ScheduledNote {
  readonly id: number;
  readonly at: Date;
  readonly title: string;
  readonly body: string;
}

/**
 * Local reminders scheduled on the phone itself: nothing is sent to or from a server. The
 * web build has none. Failures are swallowed: a reminder is never worth an error.
 */
export interface NotificationService {
  readonly available: boolean;
  /** Asks the system once; true when reminders may be shown. */
  requestPermission(): Promise<boolean>;
  /** Replaces every pending reminder with these (an empty list just clears them). */
  replaceAll(notes: readonly ScheduledNote[]): Promise<void>;
}

export class NoNotificationService implements NotificationService {
  readonly available = false;

  requestPermission(): Promise<boolean> {
    return Promise.resolve(false);
  }

  replaceAll(): Promise<void> {
    return Promise.resolve();
  }
}

/** The Capacitor plugin loads on first use, so the web build never carries it. */
export class NativeNotificationService implements NotificationService {
  readonly available = true;

  async requestPermission(): Promise<boolean> {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return true;
      if (current.display === 'denied') return false;
      return (await LocalNotifications.requestPermissions()).display === 'granted';
    } catch {
      return false;
    }
  }

  async replaceAll(notes: readonly ScheduledNote[]): Promise<void> {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map(({ id }) => ({ id })),
        });
      }
      if (notes.length === 0) return;
      if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
      await LocalNotifications.schedule({
        notifications: notes.map((note) => ({
          id: note.id,
          title: note.title,
          body: note.body,
          schedule: { at: note.at, allowWhileIdle: false },
          // Inexact on purpose: the app has no exact-alarm permission (see the Android
          // build), and asking for an exact one would send the player to system settings.
          isExactNotification: false,
          smallIcon: 'ic_stat_mosaic',
        })),
      });
    } catch {
      // A phone that refuses to schedule simply gets no reminder.
    }
  }
}

export function createNotificationService(): NotificationService {
  return Capacitor.isNativePlatform()
    ? new NativeNotificationService()
    : new NoNotificationService();
}
