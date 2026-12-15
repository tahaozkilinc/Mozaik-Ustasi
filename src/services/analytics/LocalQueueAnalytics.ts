import type { KeyValueStorage } from '../storage/keyValue';
import type { AnalyticsEvent, AnalyticsService, QueuedEvent } from './AnalyticsService';

export const ANALYTICS_QUEUE_KEY = 'mozaik.analytics.queue';
export const ANALYTICS_QUEUE_LIMIT = 500;

/** Writes events to a bounded local queue; a real SDK would drain it when online. */
export class LocalQueueAnalytics implements AnalyticsService {
  private queue: QueuedEvent[];

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.queue = this.read();
  }

  track(event: AnalyticsEvent): void {
    const seq = (this.queue[this.queue.length - 1]?.seq ?? 0) + 1;
    this.queue.push({ seq, at: this.now().toISOString(), name: event.name, params: event.params });
    if (this.queue.length > ANALYTICS_QUEUE_LIMIT) {
      this.queue = this.queue.slice(this.queue.length - ANALYTICS_QUEUE_LIMIT);
    }
    this.storage.setItem(ANALYTICS_QUEUE_KEY, JSON.stringify(this.queue));
  }

  pending(): readonly QueuedEvent[] {
    return this.queue;
  }

  clear(): void {
    this.queue = [];
    this.storage.removeItem(ANALYTICS_QUEUE_KEY);
  }

  private read(): QueuedEvent[] {
    try {
      const parsed: unknown = JSON.parse(this.storage.getItem(ANALYTICS_QUEUE_KEY) ?? '[]');
      return Array.isArray(parsed) ? (parsed as QueuedEvent[]) : [];
    } catch {
      return [];
    }
  }
}
