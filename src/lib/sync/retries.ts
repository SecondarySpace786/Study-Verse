import type { SyncFailure } from "@/lib/sync/types";

const FIRST_DELAY = 2_000;
const MAX_DELAY = 5 * 60_000;

export const backoff = (attempts: number) => Math.min(FIRST_DELAY * 2 ** (attempts - 1), MAX_DELAY);

/** What failed, and when each item may be tried again. */
export class Retries {
  private items = new Map<string, { message: string; attempts: number; at: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  fail(key: string, message: string): void {
    const attempts = (this.items.get(key)?.attempts ?? 0) + 1;
    this.items.set(key, { message, attempts, at: this.now() + backoff(attempts) });
  }

  ready(key: string): boolean {
    return (this.items.get(key)?.at ?? 0) <= this.now();
  }

  succeed(key: string): void {
    this.items.delete(key);
  }

  /** Forgets failures under `prefix` that are not in `keys`. */
  keep(prefix: string, keys: Set<string>): void {
    for (const key of this.items.keys()) if (key.startsWith(prefix) && !keys.has(key)) this.items.delete(key);
  }

  reset(): void {
    this.items.clear();
  }

  list(): SyncFailure[] {
    return [...this.items].map(([key, { message }]) => ({ key, message }));
  }

  /** Milliseconds until the next item is due, or null when nothing failed. */
  nextDelay(): number | null {
    if (!this.items.size) return null;
    return Math.max(0, Math.min(...[...this.items.values()].map((i) => i.at)) - this.now());
  }
}
