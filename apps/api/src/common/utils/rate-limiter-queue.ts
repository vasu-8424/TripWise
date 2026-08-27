import { Logger } from '@nestjs/common';

export interface RateLimiterOptions {
  qps?: number;
  concurrency?: number;
  maxCallsPerDestination?: number;
}

/**
 * In-memory asynchronous rate limiter queue with sliding-window throttle,
 * concurrency management, and per-destination safety caps.
 */
export class RateLimiterQueue {
  private readonly logger = new Logger(RateLimiterQueue.name);
  private readonly intervalMs: number;
  private readonly concurrency: number;
  private readonly maxCallsPerDestination: number;
  private activeCount = 0;
  private lastCallTime = 0;
  private destinationCallCounts = new Map<string, number>();
  private queue: Array<{
    task: () => Promise<unknown>;
    resolve: (val: unknown) => void;
    reject: (err: unknown) => void;
  }> = [];

  constructor(options: RateLimiterOptions = {}) {
    const qps = options.qps || 5;
    this.intervalMs = Math.ceil(1000 / qps);
    this.concurrency = options.concurrency || 2;
    this.maxCallsPerDestination =
      options.maxCallsPerDestination ??
      (Number(process.env.MAX_PLACES_API_CALLS_PER_DESTINATION) || 30);
  }

  /**
   * Checks if an additional API call can be made for this destination without
   * exceeding MAX_PLACES_API_CALLS_PER_DESTINATION.
   */
  canMakeCall(destination: string): boolean {
    const key = destination.toLowerCase().trim();
    const count = this.destinationCallCounts.get(key) || 0;
    return count < this.maxCallsPerDestination;
  }

  /**
   * Increments the API call counter for a destination.
   */
  incrementCallCount(destination: string): number {
    const key = destination.toLowerCase().trim();
    const current = this.destinationCallCounts.get(key) || 0;
    const next = current + 1;
    this.destinationCallCounts.set(key, next);
    return next;
  }

  /**
   * Returns current call count for destination.
   */
  getCallCount(destination: string): number {
    const key = destination.toLowerCase().trim();
    return this.destinationCallCounts.get(key) || 0;
  }

  /**
   * Resets counter for destination.
   */
  resetCallCount(destination: string): void {
    const key = destination.toLowerCase().trim();
    this.destinationCallCounts.delete(key);
  }

  /**
   * Enqueues an async task, executing it within the rate limit and concurrency bounds.
   */
  async enqueue<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        task: task as () => Promise<unknown>,
        resolve: resolve as (val: unknown) => void,
        reject,
      });
      this.processQueue();
    });
  }

  /**
   * Processes queued tasks obeying concurrency and interval spacing.
   */
  private async processQueue(): Promise<void> {
    if (this.queue.length === 0 || this.activeCount >= this.concurrency) {
      return;
    }

    const now = Date.now();
    const timeSinceLast = now - this.lastCallTime;
    if (timeSinceLast < this.intervalMs) {
      const waitTime = this.intervalMs - timeSinceLast;
      setTimeout(() => this.processQueue(), waitTime);
      return;
    }

    const item = this.queue.shift();
    if (!item) return;

    this.activeCount++;
    this.lastCallTime = Date.now();

    try {
      const result = await item.task();
      item.resolve(result);
    } catch (err) {
      item.reject(err);
    } finally {
      this.activeCount--;
      // Trigger next task in queue
      this.processQueue();
    }
  }

  /**
   * Utility helper to pause execution for a given number of milliseconds
   * (e.g. required 2,000ms delay for Google Places next_page_token).
   */
  static async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
