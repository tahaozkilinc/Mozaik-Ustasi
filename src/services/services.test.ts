import { describe, expect, it } from 'vitest';
import { createDefaultSave } from '../core/save';
import { FakeAdService } from './ads/FakeAdService';
import { TrackedAdService } from './ads/TrackedAdService';
import { ANALYTICS_QUEUE_LIMIT, LocalQueueAnalytics } from './analytics/LocalQueueAnalytics';
import { FakePurchaseService } from './purchase/FakePurchaseService';
import { MemoryStorage } from './storage/keyValue';
import { SAVE_KEY, StorageSaveStore } from './storage/storageSaveStore';

describe('save store', () => {
  it('persists and reloads a save', () => {
    const storage = new MemoryStorage();
    const save = { ...createDefaultSave(), coins: 777, completedLevels: [1, 2] };
    new StorageSaveStore(storage).save(save);
    expect(new StorageSaveStore(storage).load()).toEqual(save);
  });

  it('recovers from a torn write using the backup', () => {
    const storage = new MemoryStorage();
    const store = new StorageSaveStore(storage);
    store.save({ ...createDefaultSave(), coins: 10 });
    store.save({ ...createDefaultSave(), coins: 20 });
    storage.setItem(SAVE_KEY, '{"version":1,"coi');
    expect(store.load().coins).toBe(10);
  });
});

describe('analytics queue', () => {
  it('queues events locally with sequence numbers', () => {
    const storage = new MemoryStorage();
    const analytics = new LocalQueueAnalytics(storage, () => new Date('2026-12-15T10:00:00Z'));
    analytics.track({
      name: 'level_start',
      params: { level: 'level-001', mode: 'classic', attempt: 1 },
    });
    analytics.track({
      name: 'booster_used',
      params: { level: 'level-001', booster: 'undo', source: 'coins' },
    });
    const reloaded = new LocalQueueAnalytics(storage);
    expect(reloaded.pending().map((e) => [e.seq, e.name])).toEqual([
      [1, 'level_start'],
      [2, 'booster_used'],
    ]);
  });

  it('drops the oldest events past the limit', () => {
    const analytics = new LocalQueueAnalytics(new MemoryStorage());
    for (let i = 0; i < ANALYTICS_QUEUE_LIMIT + 5; i++) {
      analytics.track({
        name: 'ad_requested',
        params: { format: 'rewarded', placement: 'booster' },
      });
    }
    expect(analytics.pending()).toHaveLength(ANALYTICS_QUEUE_LIMIT);
    expect(analytics.pending()[0]?.seq).toBe(6);
  });
});

describe('fake monetisation services', () => {
  it('tracks requested and completed ads', async () => {
    const analytics = new LocalQueueAnalytics(new MemoryStorage());
    const ads = new TrackedAdService(new FakeAdService(() => Promise.resolve(true)), analytics);
    expect(await ads.show('rewarded', 'booster')).toBe('completed');
    expect(analytics.pending().map((e) => e.name)).toEqual(['ad_requested', 'ad_completed']);
  });

  it('reports unavailable ads without a completion event', async () => {
    const analytics = new LocalQueueAnalytics(new MemoryStorage());
    const fake = new FakeAdService(() => Promise.resolve(true));
    fake.setSimulatedReady(false);
    expect(await new TrackedAdService(fake, analytics).show('interstitial', 'level_end')).toBe(
      'unavailable',
    );
    expect(analytics.pending().map((e) => e.name)).toEqual(['ad_requested']);
  });

  it('turns the confirmation answer into a purchase result', async () => {
    const yes = new FakePurchaseService(() => Promise.resolve(true));
    const no = new FakePurchaseService(() => Promise.resolve(false));
    expect(await yes.purchase('remove_ads')).toBe('purchased');
    expect(await no.purchase('remove_ads')).toBe('cancelled');
    expect((await yes.products()).map((p) => p.id)).toContain('starter_pack');
  });
});
