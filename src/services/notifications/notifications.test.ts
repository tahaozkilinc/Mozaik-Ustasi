import { beforeEach, describe, expect, it, vi } from 'vitest';

const plugin = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  getPending: vi.fn(),
  cancel: vi.fn(),
  schedule: vi.fn(),
}));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }));

const { NativeNotificationService, NoNotificationService } = await import('./NotificationService');

const note = { id: 101, at: new Date(2026, 0, 2, 19), title: 'Gift', body: 'Waiting' };

describe('local reminders', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    plugin.checkPermissions.mockResolvedValue({ display: 'granted' });
    plugin.getPending.mockResolvedValue({ notifications: [{ id: 7 }] });
  });

  it('replaces what was pending and never asks for an exact alarm', async () => {
    await new NativeNotificationService().replaceAll([note]);
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
    const [{ notifications }] = plugin.schedule.mock.calls[0] as [
      { notifications: Record<string, unknown>[] },
    ];
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({ id: 101, isExactNotification: false });
  });

  it('schedules nothing without permission and swallows plugin errors', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'denied' });
    const service = new NativeNotificationService();
    await service.replaceAll([note]);
    expect(plugin.schedule).not.toHaveBeenCalled();
    expect(await service.requestPermission()).toBe(false);
    expect(plugin.requestPermissions).not.toHaveBeenCalled();

    plugin.getPending.mockRejectedValue(new Error('no plugin'));
    await expect(service.replaceAll([note])).resolves.toBeUndefined();
  });

  it('asks the system only while the answer is still open', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'prompt' });
    plugin.requestPermissions.mockResolvedValue({ display: 'granted' });
    expect(await new NativeNotificationService().requestPermission()).toBe(true);
    expect(plugin.requestPermissions).toHaveBeenCalledTimes(1);
  });

  it('has nothing on the web', async () => {
    const service = new NoNotificationService();
    expect(service.available).toBe(false);
    expect(await service.requestPermission()).toBe(false);
  });
});
