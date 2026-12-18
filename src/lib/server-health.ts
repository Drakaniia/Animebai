import type { StreamSource } from "./types.ts";

export function serverHealthKey(source: Pick<StreamSource, "id" | "provider" | "providerId">): string {
  return source.providerId || source.provider || source.id;
}

export function nextFallbackSource(
  sources: StreamSource[],
  triedIds: ReadonlySet<string>,
): StreamSource | null {
  return sources.find((s) => !triedIds.has(s.id)) ?? null;
}

export class ServerHealthTracker {
  #failed = new Set<string>();
  #lastHealthy: string | null = null;

  get lastHealthyKey(): string | null {
    return this.#lastHealthy;
  }

  markHealthy(source: StreamSource): void {
    const key = serverHealthKey(source);
    this.#failed.delete(key);
    this.#lastHealthy = key;
  }

  markFailed(source: StreamSource): void {
    const key = serverHealthKey(source);
    this.#failed.add(key);
    if (this.#lastHealthy === key) {
      this.#lastHealthy = null;
    }
  }

  order(streams: StreamSource[]): StreamSource[] {
    if (streams.length <= 1) return streams;
    const preferred: StreamSource[] = [];
    const healthy: StreamSource[] = [];
    const failed: StreamSource[] = [];

    for (const s of streams) {
      const key = serverHealthKey(s);
      if (this.#failed.has(key)) {
        failed.push(s);
      } else if (this.#lastHealthy && key === this.#lastHealthy) {
        preferred.push(s);
      } else {
        healthy.push(s);
      }
    }

    return [...preferred, ...healthy, ...failed];
  }

  reset(): void {
    this.#failed.clear();
    this.#lastHealthy = null;
  }
}

export const sessionServerHealth = new ServerHealthTracker();
